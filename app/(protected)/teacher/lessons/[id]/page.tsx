import {createHash} from 'node:crypto';
import {notFound} from 'next/navigation';
import Link from 'next/link';
import {prisma} from '@/lib/prisma';
import {requireRole} from '@/lib/auth-session';
import {readBlocks} from '@/lib/lesson-blocks';
import {LessonBuilder,LessonPreview} from '@/components/lesson-builder';
import {saveAssignedLesson} from '@/lib/assigned-lesson-actions';
export const maxDuration=300;
export default async function Page({params}:{params:Promise<{id:string}>}){
 const {user}=await requireRole('TEACHER');const {id}=await params;
 const l=await prisma.classroomLesson.findFirst({where:{id,classroom:{teacherId:user.id}},include:{classroom:{select:{archivedAt:true}}}});
 if(!l)notFound();
 const backHref=`/teacher/classes/${l.classroomId}?tab=learning`;
 if(l.openedAt||l.classroom.archivedAt)return <main className="mx-auto grid max-w-3xl gap-6 pb-10"><Link href={backHref} className="text-sm text-primary">← К обучению класса</Link><h1 className="text-2xl font-semibold">{l.title}</h1><p className="text-sm text-muted-foreground">Материалы выданного урока зафиксированы. Работы и оценки доступны в журнале класса.</p><div className="flex flex-wrap gap-2">{readBlocks(l.blocks,l.theory).flatMap(b=>b.type==='code'&&b.assignmentId?[<Link key={b.id} className="rounded-lg border bg-card px-4 py-2 text-sm text-primary hover:bg-muted" href={`/teacher/classes/${l.classroomId}?tab=gradebook&assignment=${b.assignmentId}`}>Работы: {b.title} →</Link>,<Link key={b.id+"-rubric"} className="rounded-lg border bg-card px-4 py-2 text-sm text-primary hover:bg-muted" href={`/teacher/assignments/${b.assignmentId}?rubric=1`}>Рубрика: {b.title}</Link>]:[])}</div><LessonPreview blocks={readBlocks(l.blocks,l.theory)}/></main>;
 const revision=parseInt(createHash('sha256').update(JSON.stringify({title:l.title,blocks:l.blocks})).digest('hex').slice(0,12),16);
 return <LessonBuilder assigned saveAction={saveAssignedLesson} backHref={backHref} programId="" id={id} initialTitle={l.title} moduleTitle={`${l.programTitle} · ${l.moduleTitle}`} initialBlocks={readBlocks(l.blocks,l.theory)} initialRevision={revision} initialChat={[]} initialChatRevision={0}/>;
}
