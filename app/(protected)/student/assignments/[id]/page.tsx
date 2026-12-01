import Link from 'next/link';
import {readBlocks} from '@/lib/lesson-blocks';
import { Suspense } from "react";
﻿import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-session";
import { StudentWorkspace } from "@/components/student-workspace";
export default function Page({ params,searchParams }: { params: Promise<{ id: string }>;searchParams:Promise<{lesson?:string}> }) {
 return <main data-student-workspace className="h-full min-h-0 w-full"><Suspense fallback={<div role="status" className="grid h-full min-h-0 grid-cols-2 gap-2 rounded-lg bg-muted/60 p-1"><div className="rounded-lg border bg-card p-6 text-muted-foreground">Загрузка условия…</div><div className="grid grid-rows-[2fr_1fr] gap-2"><div className="rounded-lg border bg-card p-6 text-muted-foreground">Загрузка редактора…</div><div className="rounded-lg border bg-card p-6 text-muted-foreground">Загрузка результатов…</div></div></div>}><AssignmentContent params={params} searchParams={searchParams} /></Suspense></main>;
}
async function AssignmentContent({ params,searchParams }: { params: Promise<{ id: string }>;searchParams:Promise<{lesson?:string}> }) {
 const { user } = await requireRole("STUDENT"); const { id } = await params;
 const a = await prisma.assignment.findFirst({ where: { id, published: true, archivedAt: null, classroom: { archivedAt: null, members: { some: { studentId: user.id, archivedAt: null } } } }, select: { publishedVersionId: true, dueAt: true, attachments: { select: { id: true, name: true } }, submissions: { where: { studentId: user.id }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, code: true, createdAt: true, status: true, score: true, results: true, feedback: true, teacherComment: true, aiStatus: true } } } });
 if (!a) notFound();
 const version = a.publishedVersionId ? await prisma.assignmentVersion.findFirst({where:{id:a.publishedVersionId,assignmentId:id}}) : null;
 if (!version) notFound();
 const tests = Array.isArray(version.tests) ? (version.tests as {input:string;expected:string;hidden:boolean}[]).filter(t=>!t.hidden).map((t,i)=>({id:String(i),input:t.input,expected:t.expected})) : [];
 const extension=await prisma.deadlineExtension.findUnique({where:{assignmentId_studentId:{assignmentId:id,studentId:user.id}},select:{dueAt:true}});
 const {lesson}=await searchParams;
 const context=lesson?await prisma.classroomLesson.findFirst({where:{id:lesson,openedAt:{not:null},classroom:{archivedAt:null,members:{some:{studentId:user.id,archivedAt:null}}}},select:{id:true,title:true,blocks:true}}):null;
 const block=context?readBlocks(context.blocks).find(b=>b.type==='code'&&b.assignmentId===id):undefined;
 const lessonHref=context&&block?`/student/lessons/${context.id}#block-${block.id}`:undefined;
 return <div className="flex h-full min-h-0 flex-col">{lessonHref&&<Link className="shrink-0 px-3 py-2 text-sm text-primary hover:underline" href={lessonHref}>← Вернуться к уроку: {context?.title}</Link>}<div className="min-h-0 flex-1"><StudentWorkspace id={id} userId={user.id} title={version.title} description={version.description} starterCode={version.starterCode} dueAt={(extension?.dueAt??version.dueAt)?.toISOString() ?? null} tests={tests} attachments={a.attachments} attempts={a.submissions.map(s=>({...s,createdAt:s.createdAt.toISOString()}))} /></div></div>;
}


