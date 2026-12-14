import { matchingStudentIds } from "@/lib/student-search";
import {requireRole} from "@/lib/auth-session";
import {prisma} from "@/lib/prisma";
import {gradeState,gradebookData} from "@/lib/gradebook";
const csv=(value:unknown)=>`"${String(value??"").replaceAll('"','""').replace(/^[=+@-]/,"'$&")}"`;
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
 const {user}=await requireRole("TEACHER");const {id}=await params;
 const classroom=await prisma.classroom.findFirst({where:{id,teacherId:user.id},select:{id:true}});if(!classroom)return new Response(null,{status:404});
 const url=new URL(request.url),q=url.searchParams.get("q")||"",assignment=url.searchParams.get("assignment")||"",state=url.searchParams.get("state")||"";
 const [members,assignments]=await Promise.all([prisma.membership.findMany({where:{classroomId:id,...(q?{studentId:{in:await matchingStudentIds(id,q)}}:{})},select:{studentId:true,student:{select:{name:true,email:true}}},orderBy:{student:{name:"asc"}}}),prisma.assignment.findMany({where:{classroomId:id,archivedAt:null,...(assignment?{id:assignment}:{})},select:{id:true,title:true},orderBy:{createdAt:"desc"}})]);
 const lines=[['Ученик','Почта','Задание','Статус','Автоматический балл','Итоговый балл','Попытки','Последняя попытка','Ручная оценка','Версия','Разные версии'].map(csv).join(',')];
 for(let i=0;i<members.length;i+=100){const batch=members.slice(i,i+100),data=await gradebookData(id,batch.map(m=>m.studentId),assignments.map(a=>a.id));for(const m of batch)for(const a of assignments){const attempts=data.attempts.filter(x=>x.studentId===m.studentId&&x.assignmentId===a.id),entry=data.entries.find(x=>x.studentId===m.studentId&&x.assignmentId===a.id),result=gradeState(attempts,entry?.overrideScore,entry?.overrideVersion);if(state&&result.state!==state)continue;lines.push([m.student.name,m.student.email,a.title,result.state,result.automatic??'',result.score??'',attempts.length,result.latest?.createdAt.toISOString()??'',entry?.overrideScore===null||entry?.overrideScore===undefined?'':'Да',result.version??'',result.mixedVersions?'mixed':''].map(csv).join(','));}}
 return new Response('\uFEFF'+lines.join('\r\n'),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="gradebook-${id}.csv"`}});
}
