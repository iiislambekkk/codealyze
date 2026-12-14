"use server";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-session";
import { z } from "zod";

export type FormResult = { errors?: Record<string,string>; message?: string; success?: string; id?:string };
const title = z.string().trim().min(1,"Введите название").max(100,"Не более 100 символов");
async function owned(id:string, teacherId:string) { return prisma.classroom.findFirst({where:{id,teacherId}}); }
export async function createClassAction(_s:FormResult, form:FormData):Promise<FormResult> {
 const {user}=await requireRole("TEACHER"); const parsed=title.safeParse(form.get("name"));
 if(!parsed.success) return {errors:{name:parsed.error.issues[0].message}};
 const classes=await prisma.classroom.findMany({where:{teacherId:user.id,archivedAt:null},select:{name:true}});
 const duplicate=classes.some(c=>c.name.toLowerCase()===parsed.data.toLowerCase());
 if(duplicate) return {errors:{name:"Класс с таким названием уже существует"}};
 const c=await prisma.classroom.create({data:{name:parsed.data,teacherId:user.id}});revalidatePath("/teacher/classes");return {id:c.id,success:"Класс создан"};
}
export async function renameClassAction(_s:FormResult, form:FormData):Promise<FormResult> {
 const {user}=await requireRole("TEACHER"); const id=String(form.get("classroomId")); if(!await owned(id,user.id)) return {message:"Класс недоступен"};
 const parsed=title.safeParse(form.get("name")); if(!parsed.success) return {errors:{name:parsed.error.issues[0].message}};
 const classes=await prisma.classroom.findMany({where:{teacherId:user.id,id:{not:id},archivedAt:null},select:{name:true}});
 const duplicate=classes.some(c=>c.name.toLowerCase()===parsed.data.toLowerCase());
 if(duplicate) return {errors:{name:"Класс с таким названием уже существует"}};
 await prisma.classroom.update({where:{id},data:{name:parsed.data}}); revalidatePath(`/teacher/classes/${id}`); revalidatePath("/teacher/classes");return {success:"Название сохранено"};
}
export async function archiveClassAction(form:FormData) { const {user}=await requireRole("TEACHER"); const id=String(form.get("classroomId")); if(!await owned(id,user.id)) throw new Error("Forbidden"); await prisma.classroom.update({where:{id},data:{archivedAt:form.get("restore")==="1"?null:new Date()}}); revalidatePath("/teacher/classes");revalidatePath(`/teacher/classes/${id}`);revalidatePath("/student");revalidatePath("/student/lessons"); }
const studentSchema=z.object({name:z.string().trim().min(1,"Введите имя").max(100),email:z.email("Введите корректную почту").max(254).transform(v=>v.toLowerCase()),password:z.string().min(12,"Не менее 12 символов").max(128)});
export async function addStudentAction(_s:FormResult,form:FormData):Promise<FormResult> { const {user}=await requireRole("TEACHER"); const id=String(form.get("classroomId")); const classroom=await owned(id,user.id);if(!classroom||classroom.archivedAt) return {message:"Класс недоступен или в архиве"};
 const email=z.email().safeParse(form.get("email")); const name=z.string().trim().min(1).max(100).safeParse(form.get("name")); const errors:Record<string,string>={}; if(!email.success) errors.email="Введите корректную почту"; if(!name.success) errors.name="Введите имя"; if(Object.keys(errors).length) return {errors};
 const existing=await prisma.user.findUnique({where:{email:String(email.data).toLowerCase()}});
 if(existing) return {message:"Если аккаунт уже существует, ученик должен самостоятельно принять приглашение. Прямое добавление недоступно."};
 else { const parsed=studentSchema.safeParse(Object.fromEntries(form)); if(!parsed.success) return {errors:Object.fromEntries(parsed.error.issues.map(i=>[String(i.path[0]),i.message]))}; const uid=randomUUID(); const password=await hashPassword(parsed.data.password); await prisma.user.create({data:{id:uid,name:parsed.data.name,email:parsed.data.email,role:"STUDENT",emailVerified:true,mustChangePassword:true,accounts:{create:{id:randomUUID(),accountId:uid,providerId:"credential",password}},memberships:{create:{classroomId:id}}}}); }
 revalidatePath(`/teacher/classes/${id}`);revalidatePath("/teacher/classes"); return {success:"Ученик добавлен"}; }
export async function setStudentAccessAction(form:FormData) {const {user}=await requireRole("TEACHER"); const classroomId=String(form.get("classroomId")),studentId=String(form.get("studentId")); const classroom=await owned(classroomId,user.id);if(!classroom||classroom.archivedAt) throw new Error("Класс недоступен или в архиве"); const member=await prisma.membership.findUnique({where:{classroomId_studentId:{classroomId,studentId}}}); if(!member) throw new Error("Not found"); await prisma.membership.update({where:{classroomId_studentId:{classroomId,studentId}},data:{archivedAt:member.archivedAt?null:new Date()}}); revalidatePath(`/teacher/classes/${classroomId}`);revalidatePath("/teacher/classes");}
export async function renameStudentAction(_s:FormResult,_form:FormData):Promise<FormResult> {void _s;void _form;await requireRole("TEACHER"); return {message:"Имя аккаунта может изменить только сам ученик в профиле."};}

