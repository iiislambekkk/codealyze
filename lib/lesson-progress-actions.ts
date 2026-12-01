"use server";
import {z} from 'zod';
import {prisma} from '@/lib/prisma';
import {requireRole} from '@/lib/auth-session';
import {readBlocks} from '@/lib/lesson-blocks';
import {gradeState} from '@/lib/gradebook';
import {revalidatePath} from 'next/cache';
const access=(studentId:string)=>({openedAt:{not:null},classroom:{archivedAt:null,members:{some:{studentId,archivedAt:null}}}});
export async function answerLessonQuestion(input:unknown){
 const {user}=await requireRole('STUDENT');
 const p=z.object({lessonId:z.string(),blockId:z.string(),selected:z.array(z.string()).min(1).max(8)}).safeParse(input);
 if(!p.success)return {error:'Выберите ответ.'};
 const d=p.data;
 const result=await prisma.$transaction(async tx=>{
 await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${d.lessonId+user.id}))`;
 const lesson=await tx.classroomLesson.findFirst({where:{id:d.lessonId,...access(user.id)}});
 if(!lesson)return {error:'Урок недоступен.'};
 const question=readBlocks(lesson.blocks,lesson.theory).find(b=>b.id===d.blockId&&b.type==='question');
 if(!question||question.type!=='question')return {error:'Вопрос недоступен.'};
 if(new Set(d.selected).size!==d.selected.length||d.selected.some(id=>!question.options.some(o=>o.id===id)))return {error:'Некорректные варианты ответа.'};
 const completed=await tx.lessonProgress.findUnique({where:{lessonId_studentId:{lessonId:lesson.id,studentId:user.id}}});
 if(completed?.completedAt)return {error:'Урок уже завершён. Ответы сохранены.'};
 const correct=question.options.every(o=>o.correct===d.selected.includes(o.id));
 await tx.lessonAnswer.upsert({where:{lessonId_studentId_blockId:{lessonId:lesson.id,studentId:user.id,blockId:question.id}},create:{lessonId:lesson.id,studentId:user.id,blockId:question.id,selected:d.selected,correct},update:{selected:d.selected,correct}});
 await tx.lessonProgress.upsert({where:{lessonId_studentId:{lessonId:lesson.id,studentId:user.id}},create:{lessonId:lesson.id,studentId:user.id},update:{}});
 return {correct,explanation:question.explanation};
 });
 revalidatePath('/student/lessons');revalidatePath('/student/lessons/[id]','page');revalidatePath('/student/programs/[id]','page');revalidatePath('/teacher/progress');return result;
}
export async function completeLesson(lessonId:string){
 const {user}=await requireRole('STUDENT');
 const result=await prisma.$transaction(async tx=>{
 await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lessonId+user.id}))`;
 const lesson=await tx.classroomLesson.findFirst({where:{id:lessonId,...access(user.id)}});
 if(!lesson)return {error:'Урок недоступен.'};
 const blocks=readBlocks(lesson.blocks,lesson.theory);
 if(!blocks.length)return {error:'Преподаватель пока не добавил материалы.'};
 const answers=await tx.lessonAnswer.findMany({where:{lessonId,studentId:user.id}});
 if(blocks.some(b=>b.type==='question'&&!answers.some(a=>a.blockId===b.id&&a.correct)))return {error:'Сначала правильно ответьте на все вопросы.'};
 for(const b of blocks){if(b.type!=='code'||!b.required)continue;
 if(!b.assignmentId)return {error:'Задача ещё не готова.'};
 const assignment=await tx.assignment.findFirst({where:{id:b.assignmentId,classroomId:lesson.classroomId,published:true,archivedAt:null}});
 if(!assignment)return {error:'Дождитесь публикации всех задач.'};
 const attempts=await tx.submission.findMany({where:{assignmentId:b.assignmentId,studentId:user.id,kind:'SUBMISSION'},include:{version:{select:{number:true}}}});
 const entry=await tx.gradeEntry.findUnique({where:{assignmentId_studentId:{assignmentId:b.assignmentId,studentId:user.id}}});
 const score=gradeState(attempts,entry?.overrideScore,entry?.overrideVersion).score;if(score==null||score<b.passingScore)return {error:`Задача «${b.title}»: необходимо ${b.passingScore}/100.`};
 }
 await tx.lessonProgress.upsert({where:{lessonId_studentId:{lessonId,studentId:user.id}},create:{lessonId,studentId:user.id,completedAt:new Date()},update:{completedAt:new Date()}});
 return {success:true};
 });revalidatePath('/student/lessons');revalidatePath('/student/lessons/[id]','page');revalidatePath('/student/programs/[id]','page');revalidatePath('/teacher/progress');return result;
}
