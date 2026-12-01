"use server";
import {revalidatePath} from "next/cache";
import {requireRole} from "@/lib/auth-session";
import {prisma} from "@/lib/prisma";
import {runPythonBatch} from "@/lib/python-runner";
import {grade,normalizeOutput} from "@/lib/grading";
import {gradeState} from "@/lib/gradebook";

async function access(assignmentId:string,studentId:string) {
 const {user}=await requireRole("TEACHER");
 const assignment=await prisma.assignment.findFirst({where:{id:assignmentId,classroom:{teacherId:user.id,members:{some:{studentId}}}},select:{classroomId:true}});
 if(!assignment) throw new Error("Нет доступа к работе");
 return {user,assignment};
}
export async function saveGrade(form:FormData) {
 const assignmentId=String(form.get("assignmentId")||""),studentId=String(form.get("studentId")||"");
 const {user,assignment}=await access(assignmentId,studentId);
 const reason=String(form.get("reason")||"").trim();
 const raw=String(form.get("score")||"").trim();
 const score=raw===""?null:Number(raw);
 if(reason.length<3 || reason.length>1000 || score!==null&&(!Number.isInteger(score)||score<0||score>100)) return {error:"Укажите целый балл от 0 до 100 и причину от 3 до 1000 символов"};
 const attempts=await prisma.submission.findMany({where:{assignmentId,studentId,kind:"SUBMISSION"},select:{status:true,score:true,createdAt:true,origin:true,sourceSubmissionId:true,version:{select:{number:true}}}});
 const version=gradeState(attempts).version;
 if(score!==null&&version===null)return {error:"Для ручной оценки нужна завершённая проверка"};
 await prisma.$transaction(async tx=>{
   const previous=await tx.gradeEntry.findUnique({where:{assignmentId_studentId:{assignmentId,studentId}}});
   await tx.gradeEntry.upsert({where:{assignmentId_studentId:{assignmentId,studentId}},create:{assignmentId,studentId,overrideScore:score,overrideVersion:version},update:{overrideScore:score,overrideVersion:version}});
   await tx.gradeChange.create({data:{assignmentId,studentId,actorId:user.id,oldScore:previous?.overrideScore??null,newScore:score,versionNumber:version,reason}});
 });
 revalidatePath(`/teacher/classes/${assignment.classroomId}`);
 revalidatePath(`/teacher/gradebook/${assignmentId}/${studentId}`);
 revalidatePath('/student/lessons/[id]', 'page');
 revalidatePath('/student/programs/[id]', 'page');
 revalidatePath('/student/assignments');
}
export async function saveExtension(form:FormData) {
 const assignmentId=String(form.get("assignmentId")||""),studentId=String(form.get("studentId")||"");
 const {assignment}=await access(assignmentId,studentId);
 const dueAt=new Date(String(form.get("dueAt")||""));const reason=String(form.get("reason")||"").trim();
 if(!Number.isFinite(dueAt.getTime())||dueAt<=new Date()||reason.length<3||reason.length>1000) return {error:"Укажите будущую дату и причину от 3 до 1000 символов"};
 await prisma.deadlineExtension.upsert({where:{assignmentId_studentId:{assignmentId,studentId}},create:{assignmentId,studentId,dueAt,reason},update:{dueAt,reason}});
 revalidatePath(`/teacher/classes/${assignment.classroomId}`);revalidatePath(`/teacher/gradebook/${assignmentId}/${studentId}`);
}
export async function saveComment(form:FormData) {
 const id=String(form.get("submissionId")||"");const comment=String(form.get("comment")||"").trim();
 if(comment.length>4000)return {error:"Комментарий не должен превышать 4000 символов"};
 const s=await prisma.submission.findUnique({where:{id},select:{assignmentId:true,studentId:true,kind:true}});
 if(!s||s.kind!=="SUBMISSION")return {error:"Работа не найдена"};
 await access(s.assignmentId,s.studentId);
 await prisma.submission.update({where:{id},data:{teacherComment:comment||null,reviewedAt:new Date()}});
 revalidatePath(`/teacher/gradebook/${s.assignmentId}/${s.studentId}`);
 revalidatePath("/teacher/classes/[id]", "page");
}
export async function regrade(form:FormData) {
 const id=String(form.get("submissionId")||"");
 const mode=form.get("mode")==="latest"?"latest":"original";
 const s=await prisma.submission.findUnique({where:{id},select:{assignmentId:true,studentId:true,kind:true,status:true,code:true,versionId:true,origin:true,sourceSubmissionId:true}});
 if(!s||s.kind!=="SUBMISSION"||!["GRADED","ERROR"].includes(s.status))return {error:"Эту попытку пока нельзя перепроверить"};
 await access(s.assignmentId,s.studentId);
 const version=mode==="latest"
  ? await prisma.assignmentVersion.findFirst({where:{assignmentId:s.assignmentId,publishedAt:{not:null}},orderBy:{number:"desc"},select:{id:true,tests:true}})
  : s.versionId ? await prisma.assignmentVersion.findFirst({where:{id:s.versionId,assignmentId:s.assignmentId},select:{id:true,tests:true}}) : null;
 if(!version||!Array.isArray(version.tests)||!version.tests.length)return {error:"Нет опубликованных тестов для проверки"};
 const created=await prisma.submission.create({data:{assignmentId:s.assignmentId,studentId:s.studentId,code:s.code,kind:"SUBMISSION",origin:mode==="latest"||s.origin==="REEVALUATION"?"REEVALUATION":"RECHECK",sourceSubmissionId:s.sourceSubmissionId??id,versionId:version.id,status:"RUNNING"}});
 try {
 const tests=version.tests as {input:string;expected:string;hidden:boolean}[];
 const results: {hidden:boolean;passed:boolean;input?:string;expected?:string;stdout?:string;stderr?:string}[]=[];
 const outputs=await runPythonBatch(s.code,tests.map(test=>test.input));
 if(outputs.length!==tests.length)throw new Error("Sandbox returned incomplete results");
 for(const [index,test] of tests.entries()){const output=outputs[index];const passed=output.exitCode===0&&!output.outputLimitExceeded&&normalizeOutput(output.stdout)===normalizeOutput(test.expected);results.push(test.hidden?{hidden:true,passed}:{hidden:false,passed,input:test.input,expected:test.expected,stdout:output.stdout,stderr:output.stderr});}
 await prisma.submission.update({where:{id:created.id},data:{status:"GRADED",score:grade(results),results,completedAt:new Date()}});
 }catch {await prisma.submission.update({where:{id:created.id},data:{status:"ERROR",failureKind:"infrastructure",completedAt:new Date()}});}
 revalidatePath(`/teacher/gradebook/${s.assignmentId}/${s.studentId}`);
 revalidatePath("/teacher/classes/[id]", "page");
}

