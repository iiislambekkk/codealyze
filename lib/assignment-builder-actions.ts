"use server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-session";
import { revalidatePath } from "next/cache";
import { runPythonBatch } from "@/lib/python-runner";
import { rubricCriteria, validRubric } from "@/lib/rubric";

export type DraftState = { errors?: Record<string,string>; message?: string; id?: string; success?: string; revision?: number };
const testSchema = z.array(z.object({input:z.string().max(5000),expected:z.string().max(5000),hidden:z.boolean()})).min(1).max(30);
const schema = z.object({classroomId:z.string().min(1),id:z.string().optional(),title:z.string().trim().min(1,"Введите название").max(200),description:z.string().trim().min(1,"Введите условие").max(20000),starterCode:z.string().max(20000),referenceCode:z.string().max(20000),rubric:z.string().max(4000).optional(),dueAt:z.string(),timezoneOffset:z.coerce.number().int().min(-840).max(840),tests:z.string(),expectedRevision:z.coerce.number().int().nonnegative()});
export async function saveBuilder(_previous:DraftState,form:FormData):Promise<DraftState> {
 const {user}=await requireRole("TEACHER");
 const parsed=schema.safeParse(Object.fromEntries(form));
 if(!parsed.success)return {errors:Object.fromEntries(parsed.error.issues.map(i=>[String(i.path[0]),i.message]))};
 const d=parsed.data;
 const criteria=d.rubric===undefined?undefined:rubricCriteria(d.rubric);
 if(criteria&&!validRubric(criteria))return {errors:{rubric:"Укажите до шести разных критериев, до 300 символов каждый"}};
 let tests:z.infer<typeof testSchema>;
 try {tests=testSchema.parse(JSON.parse(d.tests));} catch {return {errors:{tests:"Добавьте от 1 до 30 корректных тестов"}};}
 if(!tests.some(t=>!t.hidden))return {errors:{tests:"Добавьте хотя бы один открытый тест"}};
 const dueAt=d.dueAt?new Date(new Date(d.dueAt).getTime()+d.timezoneOffset*60000):null;
 if(dueAt&&Number.isNaN(dueAt.getTime()))return {errors:{dueAt:"Выберите корректную дату"}};
 const outcome=await prisma.$transaction(async tx=>{
  await tx.$executeRaw`UPDATE "user" SET "id" = "id" WHERE 0`;
  const classroom=await tx.classroom.findFirst({where:{id:d.classroomId,teacherId:user.id,archivedAt:null}});
  if(!classroom)return {message:"Класс недоступен"};
  const data={title:d.title,description:d.description,starterCode:d.starterCode,referenceCode:d.referenceCode,dueAt,...(criteria?{rubric:criteria.join("\n")}:{})};
  if(d.id){
   const a=await tx.assignment.findFirst({where:{id:d.id,classroomId:d.classroomId,archivedAt:null}});
   if(!a)return {message:"Задание недоступно"};
   if(a.draftRevision!==d.expectedRevision)return {message:"Черновик изменён в другой вкладке. Обновите страницу."};
   await tx.testCase.deleteMany({where:{assignmentId:a.id}});
   await tx.assignment.update({where:{id:a.id},data:{...data,draftRevision:{increment:1}}});
   await tx.testCase.createMany({data:tests.map((t,position)=>({...t,position,assignmentId:a.id}))});
   return {id:a.id,revision:a.draftRevision+1,success:"Черновик сохранён"};
  }
  const a=await tx.assignment.create({data:{...data,classroomId:d.classroomId,draftRevision:1,tests:{create:tests.map((t,position)=>({...t,position}))}}});
  return {id:a.id,revision:1,success:"Черновик сохранён"};
 });
 if(outcome.id){revalidatePath(`/teacher/assignments/${outcome.id}`);revalidatePath(`/teacher/classes/${d.classroomId}`);}
 return outcome;
}

export async function publishAssignment(_previous:DraftState,form:FormData):Promise<DraftState>{
 const {user}=await requireRole("TEACHER");const id=String(form.get("id")||"");
 const a=await prisma.assignment.findFirst({where:{id,classroom:{teacherId:user.id,archivedAt:null},archivedAt:null},include:{tests:{orderBy:{position:"asc"}}}});
 if(!a)return {message:"Задание недоступно"};
 if(a.published)return {message:"Задание уже опубликовано"};
 if(!a.title.trim()||!a.description.trim()||!a.tests.length||!a.tests.some(t=>!t.hidden))return {message:"Заполните название, условие и хотя бы один открытый тест"};
 if(!a.referenceCode.trim())return {message:"Добавьте эталонное решение и сохраните черновик"};
 let outputs;
 try { outputs = await runPythonBatch(a.referenceCode, a.tests.map(t => t.input)); }
 catch { return {message:"Sandbox недоступен. Публикация отменена."}; }
 if (outputs.length !== a.tests.length) return {message:"Sandbox вернул неполные результаты. Публикация отменена."};
 for(let i=0;i<a.tests.length;i++){
  const t=a.tests[i];const result=outputs[i];
  if(result.exitCode!==0||result.outputLimitExceeded)return {message:`Тест ${i+1}: эталон завершился с ошибкой: ${result.stderr.slice(0,300)||`код ${result.exitCode}`}`};
  if(result.stdout.replace(/\r\n/g,"\n").trimEnd()!==t.expected.replace(/\r\n/g,"\n").trimEnd())return {message:`Тест ${i+1}: вывод эталона не совпадает с ожидаемым`};
 }
 const expectedRevision=a.draftRevision;
 const outcome=await prisma.$transaction(async tx=>{
  await tx.$executeRaw`UPDATE "user" SET "id" = "id" WHERE 0`;
  const current=await tx.assignment.findFirst({where:{id,classroom:{teacherId:user.id,archivedAt:null},archivedAt:null},include:{tests:{orderBy:{position:"asc"}}}});
  if(!current||current.draftRevision!==expectedRevision||current.published)return {message:"Задание изменилось во время проверки. Проверьте и опубликуйте снова."};
  const previous=await tx.assignmentVersion.findFirst({where:{assignmentId:id},orderBy:{number:"desc"}});
  const v=await tx.assignmentVersion.create({data:{assignmentId:id,number:(previous?.number??0)+1,title:current.title,description:current.description,starterCode:current.starterCode,rubric:current.rubric,dueAt:current.dueAt,tests:current.tests.map(t=>({input:t.input,expected:t.expected,hidden:t.hidden})),publishedAt:new Date()}});
  await tx.assignment.update({where:{id},data:{published:true,publishedVersionId:v.id}});
  await tx.auditEvent.create({data:{actorId:user.id,resourceType:"Assignment",resourceId:id,action:"PUBLISH",details:{version:v.number}}});
  return {success:`Опубликована версия ${v.number}`};
 });
 revalidatePath(`/teacher/assignments/${id}`);revalidatePath(`/teacher/classes/${a.classroomId}`);return outcome;
}
export async function unpublishAssignment(form:FormData){
 const {user}=await requireRole("TEACHER");const id=String(form.get("id")||"");
 await prisma.$transaction(async tx=>{await tx.$executeRaw`UPDATE "user" SET "id" = "id" WHERE 0`;const a=await tx.assignment.findFirst({where:{id,classroom:{teacherId:user.id}}});if(!a)throw new Error("Задание недоступно");if(a.published){await tx.assignment.update({where:{id},data:{published:false}});await tx.auditEvent.create({data:{actorId:user.id,resourceType:"Assignment",resourceId:id,action:"UNPUBLISH"}});}});
 revalidatePath(`/teacher/assignments/${id}`);
}
export async function copyAssignment(form:FormData){const {user}=await requireRole("TEACHER");const id=String(form.get("id"));const a=await prisma.assignment.findFirst({where:{id,classroom:{teacherId:user.id}},include:{tests:true}});if(!a)throw new Error("Forbidden");const c=await prisma.assignment.create({data:{classroomId:a.classroomId,title:`Копия: ${a.title}`,description:a.description,starterCode:a.starterCode,referenceCode:a.referenceCode,rubric:a.rubric,dueAt:a.dueAt,tests:{create:a.tests.map(t=>({input:t.input,expected:t.expected,hidden:t.hidden,position:t.position}))}}});revalidatePath(`/teacher/classes/${a.classroomId}`);const {redirect}=await import("next/navigation");redirect(`/teacher/assignments/${c.id}`)}
