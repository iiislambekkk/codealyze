"use server";
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/auth-session';
import { revalidatePath } from 'next/cache';
import {readBlocks} from '@/lib/lesson-blocks';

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
 await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id+classroomId}))`;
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
 await prisma.$transaction(async tx=>{
 const id=String(form.get('lessonId'));
 await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
 const lesson=await tx.classroomLesson.findFirst({where:{id,openedAt:null,classroom:{teacherId:user.id,archivedAt:null}}});
 if(!lesson)return;
 const blocks=readBlocks(lesson.blocks,lesson.theory);
 for(const b of blocks){if(b.type!=='code')continue;
 const assignment=await tx.assignment.create({data:{classroomId:lesson.classroomId,title:b.title||lesson.title,description:b.description,starterCode:b.starterCode,referenceCode:b.referenceCode,tests:{create:b.tests.map((t,position)=>({...t,position}))}}});
 b.assignmentId=assignment.id;
 }
 await tx.classroomLesson.update({where:{id},data:{openedAt:new Date(),blocks}});
 });
 revalidatePath('/teacher/library');revalidatePath('/teacher/library/programs/[id]','page');revalidatePath('/student/lessons');revalidatePath('/student/lessons/[id]','page');revalidatePath('/student/programs/[id]','page');revalidatePath('/teacher/classes/[id]','page');
}
export async function createModule(form:FormData){
 const {user}=await requireRole('TEACHER');const programId=String(form.get('programId'));
 await prisma.$transaction(async tx=>{await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${programId}))`;await tx.learningProgram.findFirstOrThrow({where:{id:programId,teacherId:user.id}});await tx.learningModule.create({data:{programId,teacherId:user.id,title:title.parse(form.get('title')),position:await tx.learningModule.count({where:{programId}})}});});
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
 await prisma.$transaction(async tx=>{const m=await tx.learningModule.findFirstOrThrow({where:{id,teacherId:user.id}});await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${m.programId}))`;const all=await tx.learningModule.findMany({where:{programId:m.programId},orderBy:[{position:'asc'},{id:'asc'}]});const at=all.findIndex(x=>x.id===id);if(at+delta<0||at+delta>=all.length)return;[all[at],all[at+delta]]=[all[at+delta],all[at]];for(let i=0;i<all.length;i++)await tx.learningModule.update({where:{id:all[i].id},data:{position:i}});});revalidatePath('/teacher/library/programs/[id]','page');
}

export async function renameProgramModule(form:FormData){
 const {user}=await requireRole('TEACHER');
 const result=await prisma.learningModule.updateMany({where:{id:String(form.get('id')),teacherId:user.id},data:{title:title.parse(form.get('title'))}});
 if(!result.count)throw Error('Модуль недоступен');revalidatePath('/teacher/library/programs/[id]','page');
}
