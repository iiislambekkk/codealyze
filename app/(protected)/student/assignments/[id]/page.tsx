import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-session";
import { SolutionEditor } from "@/components/solution-editor";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
 const { user } = await requireRole("STUDENT"); const { id } = await params;
 const a = await prisma.assignment.findFirst({ where: { id, published: true, classroom: { members: { some: { studentId: user.id } } } }, select: { title: true, description: true, starterCode: true, dueAt: true, tests: { where: { hidden: false }, orderBy: { position: "asc" }, select: { id: true, input: true, expected: true } }, submissions: { where: { studentId: user.id }, orderBy: { createdAt: "desc" }, take: 20 } } });
 if (!a) notFound();
 return <main className="mx-auto grid w-full max-w-5xl gap-6"><Link href="/student">← Все задания</Link><h1 className="text-3xl font-semibold">{a.title}</h1><p className="whitespace-pre-wrap">{a.description}</p><p>Срок: {a.dueAt?.toISOString() ?? "не установлен"}</p>{a.tests.map(t => <pre className="overflow-auto rounded border p-3" key={t.id}>{"Ввод:\n"}{t.input}{"\nОжидание:\n"}{t.expected}</pre>)}<SolutionEditor userId={user.id} id={id} initialCode={a.submissions[0]?.code ?? a.starterCode} closed={Boolean(a.dueAt && a.dueAt < new Date())} /><h2 className="text-xl">Последние 20 попыток</h2>{a.submissions.map(s => <details className="rounded border p-4" key={s.id}><summary>{s.createdAt.toISOString()} · {s.status} · {s.score ?? "—"}/100</summary><pre className="overflow-auto whitespace-pre-wrap">{s.code}</pre><pre className="overflow-auto whitespace-pre-wrap">{JSON.stringify(s.results, null, 2)}</pre><p className="whitespace-pre-wrap">{s.feedback}</p></details>)}</main>;
}
