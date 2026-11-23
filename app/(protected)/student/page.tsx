import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-session";
export default async function Page() {
 const { user } = await requireRole("STUDENT");
 const classes = await prisma.classroom.findMany({ where: { members: { some: { studentId: user.id } } }, include: { assignments: { where: { published: true }, include: { submissions: { where: { studentId: user.id }, orderBy: { createdAt: "desc" }, take: 1 } } } } });
 return <main className="mx-auto grid w-full max-w-5xl gap-6"><h1 className="text-3xl font-semibold">Мои задания</h1>{!classes.length && <p>Попросите преподавателя добавить вас в класс.</p>}{classes.map(c => <section className="grid gap-3" key={c.id}><h2 className="text-xl">{c.name}</h2>{!c.assignments.length && <p>Опубликованных заданий пока нет.</p>}{c.assignments.map(a => <Link className="rounded-lg border p-5" key={a.id} href={`/student/assignments/${a.id}`}>{a.title} · Последняя оценка: {a.submissions[0]?.score ?? "—"}/100</Link>)}</section>)}</main>;
}
