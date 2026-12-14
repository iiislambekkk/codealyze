"use server";
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/auth-session';
import { revalidatePath } from 'next/cache';
import {runPythonBatch} from '@/lib/python-runner';
import {normalizeOutput} from '@/lib/grading';
import {readBlocks} from '@/lib/lesson-blocks';
import {rubricCriteria,validRubric} from '@/lib/rubric';

export async function createLessonDraft(form:FormData){
 const {user}=await requireRole('TEACHER');
 const moduleId=String(form.get('moduleId'));
 const lesson=await prisma.$transaction(async tx=>{
 await tx.learningModule.findFirstOrThrow({where:{id:moduleId,teacherId:user.id}});
 return tx.learningLesson.create({data:{moduleId,title:title.parse(form.get('title')),theory:'',position:await tx.learningLesson.count({where:{moduleId}})}});
 });
 revalidatePath('/teacher/library');revalidatePath('/teacher/library/programs/[id]','page');return {id:lesson.id};
}
const title=z.string().trim().min(1).max(200);
export async function createProgram(form:FormData){
 const {user}=await requireRole('TEACHER');
 await prisma.learningProgram.create({data:{title:title.parse(form.get('title')),description:z.string().max(10000).parse(form.get('description')??''),teacherId:user.id}});revalidatePath('/teacher/library');revalidatePath('/teacher/library/programs/[id]','page');
}
export async function updateProgram(form:FormData){
 const {user}=await requireRole('TEACHER');const id=String(form.get('id'));
 const result=await prisma.learningProgram.updateMany({where:{id,teacherId:user.id},data:{title:title.parse(form.get('title')),description:z.string().max(10000).parse(form.get('description')??'')}});
 if(!result.count)throw Error('Программа недоступна');revalidatePath('/teacher/library');revalidatePath('/teacher/library/programs/'+id);
}
export async function assignProgram(form:FormData){
 const {user}=await requireRole('TEACHER');
 await prisma.$transaction(async tx=>{
 const classroomId=String(form.get('classroomId')),id=String(form.get('programId'));
 await tx.$executeRaw`UPDATE "user" SET "id" = "id" WHERE 0`;
 await tx.classroom.findFirstOrThrow({where:{id:classroomId,teacherId:user.id,archivedAt:null}});
 const program=await tx.learningProgram.findFirstOrThrow({where:{id,teacherId:user.id},include:{modules:{orderBy:[{position:'asc'},{id:'asc'}],include:{lessons:{orderBy:[{position:'asc'},{id:'asc'}]}}}}});
 if(await tx.classroomProgram.findFirst({where:{classroomId,sourceProgramId:id}}))throw Error('Программа уже назначена');
 const rows=program.modules.flatMap(m=>m.lessons.map(l=>({classroomId,programTitle:program.title,moduleTitle:m.title,moduleKey:m.id,title:l.title,theory:l.theory,blocks:readBlocks(l.blocks,l.theory)})));
 if(!rows.length)throw Error('Добавьте уроки перед назначением');
 const assigned=await tx.classroomProgram.create({data:{classroomId,sourceProgramId:id,title:program.title,description:program.description}});
 await tx.classroomLesson.createMany({data:rows.map((r,position)=>({...r,position,assignedProgramId:assigned.id}))});
 },{timeout:15000});revalidatePath('/teacher/library/programs/[id]','page');revalidatePath('/student/lessons');revalidatePath('/teacher/classes/[id]','page');revalidatePath('/teacher/classes');
}
export async function openLesson(form:FormData){
 const {user}=await requireRole('TEACHER');
 const id=String(form.get('lessonId')||'');
 const lesson=await prisma.classroomLesson.findFirst({where:{id,classroom:{teacherId:user.id,archivedAt:null}}});
 if(!lesson)return {error:'Урок недоступен'};
 const blocks=readBlocks(lesson.blocks,lesson.theory);
 if(!blocks.length)return {error:'Добавьте материалы перед открытием урока'};
 for(const [index,b] of blocks.entries()){
  if(b.type==='theory'&&!b.content.trim())return {error:`Блок ${index+1}: заполните теорию или удалите пустой блок`};
  if(b.type==='question'&&(!b.prompt.trim()||b.options.some(o=>!o.text.trim())||new Set(b.options.map(o=>o.id)).size!==b.options.length))return {error:`Блок ${index+1}: заполните вопрос и все варианты ответа`};
 }
 const codes=blocks.filter(b=>b.type==='code');
 const existing=codes.length?await prisma.assignment.findMany({where:{id:{in:codes.flatMap(b=>b.assignmentId?[b.assignmentId]:[])},classroomId:lesson.classroomId,archivedAt:null},include:{tests:{orderBy:{position:'asc'}}}}):[];
 // Network execution happens before the transaction: no database locks while Sandbox runs.
 for(const b of codes){
  const current=existing.find(a=>a.id===b.assignmentId);
  if(current?.published&&current.publishedVersionId)continue;
  if(b.criteria&&!validRubric(rubricCriteria(b.criteria)))return {error:`«${b.title}»: укажите до шести разных критериев, до 300 символов каждый.`};
  const task=current??b;
  if(!task.title.trim()||!task.description.trim()||!task.referenceCode.trim()||!task.tests.length||!task.tests.some(t=>!t.hidden))return {error:`«${b.title||'Задача'}»: заполните условие, эталон и хотя бы один открытый тест`};
  try{
   const outputs=await runPythonBatch(task.referenceCode,task.tests.map(t=>t.input));
   if(outputs.length!==task.tests.length)return {error:`«${task.title}»: проверка вернула неполные результаты`};
   for(let i=0;i<outputs.length;i++){const r=outputs[i];if(r.exitCode!==0||r.outputLimitExceeded||normalizeOutput(r.stdout)!==normalizeOutput(task.tests[i].expected))return {error:`«${task.title}», тест ${i+1}: эталон не прошёл проверку. Исправьте материал перед открытием урока.`};}
  }catch{return {error:`«${task.title}»: Sandbox недоступен. Урок не открыт, повторите попытку позже.`};}
 }
 const outcome=await prisma.$transaction(async tx=>{
  await tx.$executeRaw`UPDATE "user" SET "id" = "id" WHERE 0`;
  const current=await tx.classroomLesson.findFirst({where:{id,classroom:{teacherId:user.id,archivedAt:null}}});
  if(!current||JSON.stringify(current.blocks)!==JSON.stringify(lesson.blocks)||current.theory!==lesson.theory)return {error:'Материалы изменились во время проверки. Повторите открытие урока.'};
  for(const b of codes){
   let a=b.assignmentId?await tx.assignment.findFirst({where:{id:b.assignmentId,classroomId:lesson.classroomId,archivedAt:null}}):null;
   if(a?.published&&a.publishedVersionId)continue;
   const checked=existing.find(x=>x.id===b.assignmentId);
   if(checked&&(!a||a.draftRevision!==checked.draftRevision))throw new Error('Задача изменена во время проверки. Повторите открытие урока.');
   if(!a){a=await tx.assignment.create({data:{classroomId:lesson.classroomId,title:b.title,description:b.description,starterCode:b.starterCode,referenceCode:b.referenceCode,rubric:b.criteria,tests:{create:b.tests.map((t,position)=>({...t,position}))}}});b.assignmentId=a.id;}
   const previous=await tx.assignmentVersion.findFirst({where:{assignmentId:a.id},orderBy:{number:'desc'},select:{number:true}});
   const task=checked??b;
   const version=await tx.assignmentVersion.create({data:{assignmentId:a.id,number:(previous?.number??0)+1,title:task.title,description:task.description,starterCode:task.starterCode,rubric:a.rubric??b.criteria??"",dueAt:a.dueAt,tests:task.tests.map(t=>({input:t.input,expected:t.expected,hidden:t.hidden})),publishedAt:new Date()}});
   await tx.assignment.update({where:{id:a.id},data:{published:true,publishedVersionId:version.id}});
  }
  await tx.classroomLesson.update({where:{id},data:{openedAt:current.openedAt??new Date(),blocks}});
  return {};
 },{timeout:20000});
 revalidatePath('/teacher/library');revalidatePath('/teacher/library/programs/[id]','page');revalidatePath('/student/lessons');revalidatePath('/student/assignments');revalidatePath('/student/lessons/[id]','page');revalidatePath('/student/programs/[id]','page');revalidatePath('/teacher/classes/[id]','page');
 return outcome;
}
export async function createModule(form:FormData){
 const {user}=await requireRole('TEACHER');const programId=String(form.get('programId'));
 await prisma.$transaction(async tx=>{await tx.$executeRaw`UPDATE "user" SET "id" = "id" WHERE 0`;await tx.learningProgram.findFirstOrThrow({where:{id:programId,teacherId:user.id}});await tx.learningModule.create({data:{programId,teacherId:user.id,title:title.parse(form.get('title')),position:await tx.learningModule.count({where:{programId}})}});});
 revalidatePath('/teacher/library');revalidatePath('/teacher/library/programs/'+programId);
}
export async function addLesson(form:FormData){const {user}=await requireRole('TEACHER');const moduleId=String(form.get('moduleId'));await prisma.$transaction(async tx=>{await tx.learningModule.findFirstOrThrow({where:{id:moduleId,teacherId:user.id}});const position=await tx.learningLesson.count({where:{moduleId}});await tx.learningLesson.create({data:{moduleId,title:title.parse(form.get('title')),theory:z.string().trim().min(1).max(50000).parse(form.get('theory')),position}});});revalidatePath('/teacher/library');}


export async function deleteLibraryLesson(form:FormData){
 const {user}=await requireRole('TEACHER');
 const result=await prisma.learningLesson.deleteMany({where:{id:String(form.get('id')),module:{teacherId:user.id}}});
 if(!result.count)throw new Error('Урок недоступен');
 revalidatePath('/teacher/library');revalidatePath('/teacher/library/programs/[id]','page');
}
export async function deleteLibraryModule(form:FormData){
 const {user}=await requireRole('TEACHER');const id=String(form.get('id'));
 await prisma.$transaction(async tx=>{
 await tx.learningModule.findFirstOrThrow({where:{id,teacherId:user.id}});
 await tx.learningModule.delete({where:{id}});
 });revalidatePath('/teacher/library');revalidatePath('/teacher/library/programs/[id]','page');
}

export async function moveProgramModule(form:FormData){
 const {user}=await requireRole('TEACHER');const id=String(form.get('id')),delta=z.coerce.number().refine(v=>v===1||v===-1).parse(form.get('delta'));
 await prisma.$transaction(async tx=>{await tx.$executeRaw`UPDATE "user" SET "id" = "id" WHERE 0`;const m=await tx.learningModule.findFirstOrThrow({where:{id,teacherId:user.id}});const all=await tx.learningModule.findMany({where:{programId:m.programId},orderBy:[{position:'asc'},{id:'asc'}]});const at=all.findIndex(x=>x.id===id);if(at+delta<0||at+delta>=all.length)return;[all[at],all[at+delta]]=[all[at+delta],all[at]];for(let i=0;i<all.length;i++)await tx.learningModule.update({where:{id:all[i].id},data:{position:i}});});revalidatePath('/teacher/library/programs/[id]','page');
}

export async function renameProgramModule(form:FormData){
 const {user}=await requireRole('TEACHER');
 const result=await prisma.learningModule.updateMany({where:{id:String(form.get('id')),teacherId:user.id},data:{title:title.parse(form.get('title'))}});
 if(!result.count)throw Error('Модуль недоступен');revalidatePath('/teacher/library/programs/[id]','page');
}
