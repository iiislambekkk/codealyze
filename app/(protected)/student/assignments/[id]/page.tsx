import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-session";
import { StudentWorkspace } from "@/components/student-workspace";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
 const { user } = await requireRole("STUDENT"); const { id } = await params;
 const a = await prisma.assignment.findFirst({ where: { id, published: true, archivedAt: null, classroom: { archivedAt: null, members: { some: { studentId: user.id, archivedAt: null } } } }, select: { publishedVersionId: true, dueAt: true, attachments: { select: { id: true, name: true } }, submissions: { where: { studentId: user.id }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, code: true, createdAt: true, status: true, score: true, results: true, feedback: true, teacherComment: true, aiStatus: true } } } });
 if (!a) notFound();
 const version = a.publishedVersionId ? await prisma.assignmentVersion.findFirst({where:{id:a.publishedVersionId,assignmentId:id}}) : null;
 if (!version) notFound();
 const tests = Array.isArray(version.tests) ? (version.tests as {input:string;expected:string;hidden:boolean}[]).filter(t=>!t.hidden).map((t,i)=>({id:String(i),input:t.input,expected:t.expected})) : [];
 const extension=await prisma.deadlineExtension.findUnique({where:{assignmentId_studentId:{assignmentId:id,studentId:user.id}},select:{dueAt:true}});
 return <main className="w-full"><Link className="mb-3 inline-block text-sm underline" href="/student">← Все задания</Link><StudentWorkspace id={id} userId={user.id} title={version.title} description={version.description} starterCode={version.starterCode} dueAt={(extension?.dueAt??version.dueAt)?.toISOString() ?? null} tests={tests} attachments={a.attachments} attempts={a.submissions.map(s=>({...s,createdAt:s.createdAt.toISOString()}))} /></main>;
}
