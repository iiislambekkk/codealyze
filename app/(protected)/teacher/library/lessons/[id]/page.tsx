import {lessonChatSchema} from '@/lib/lesson-chat';
import {notFound} from 'next/navigation';
import {prisma} from '@/lib/prisma';
import {requireRole} from '@/lib/auth-session';
import {readBlocks} from '@/lib/lesson-blocks';
import {LessonBuilder} from '@/components/lesson-builder';
export const maxDuration=60;
export default async function Page({params}:{params:Promise<{id:string}>}){
 const {user}=await requireRole('TEACHER');const {id}=await params;
 const lesson=await prisma.learningLesson.findFirst({where:{id,module:{teacherId:user.id}},include:{module:{select:{title:true,programId:true}}}});
 if(!lesson)notFound();
 return <LessonBuilder programId={lesson.module.programId} id={lesson.id} initialTitle={lesson.title} moduleTitle={lesson.module.title} initialBlocks={readBlocks(lesson.blocks,lesson.theory)} initialRevision={lesson.revision} initialChat={lessonChatSchema.safeParse(lesson.chat).data??[]} initialChatRevision={lesson.chatRevision}/>;
}
