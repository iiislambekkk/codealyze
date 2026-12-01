"use server";
import {prisma} from '@/lib/prisma';
import {requireRole} from '@/lib/auth-session';
import {lessonChatSchema} from '@/lib/lesson-chat';
import {z} from 'zod';
export async function saveLessonChat(input:unknown){
 const {user}=await requireRole('TEACHER');
 const d=z.object({id:z.string(),revision:z.number().int().nonnegative(),chat:lessonChatSchema}).parse(input);
 if(JSON.stringify(d.chat).length>700000)throw Error('chat_limit');
 const result=await prisma.learningLesson.updateMany({where:{id:d.id,chatRevision:d.revision,module:{teacherId:user.id}},data:{chat:d.chat,chatRevision:{increment:1}}});
 if(!result.count)throw Error('chat_conflict');
 return {revision:d.revision+1};
}
