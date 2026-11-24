import Link from 'next/link';
import {AcceptInvitationForm} from '@/components/class-invitation-forms';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/auth-session';
import { Card, CardContent } from '@/components/ui/card';
export default async function Page() {
 const { user } = await requireRole('STUDENT');
 const classes = await prisma.classroom.findMany({ where: { archivedAt:null, members: { some: { studentId: user.id, archivedAt:null } } }, include: { assignments: { where: { published: true, archivedAt:null }, include: { versions:{where:{publishedAt:{not:null}},orderBy:{number:"desc"},take:1}, submissions: { where: { studentId: user.id, kind: "SUBMISSION", status: "GRADED" }, orderBy: [{ score: "desc" }, { createdAt: "asc" }], take: 1 } } } } });
 return <main className="grid gap-8"><div><p className="text-sm text-muted-foreground">Ученик / Обзор</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Мои задания</h1><p className="mt-2 text-muted-foreground">Откройте задание, чтобы начать работу или посмотреть результат.</p></div><AcceptInvitationForm/>{!classes.length && <Card><CardContent className="py-8 text-muted-foreground">Попросите преподавателя добавить вас в класс. Здесь появятся опубликованные задания.</CardContent></Card>}{classes.map(c => <section className="grid gap-3" key={c.id}><h2 className="text-xl font-semibold">{c.name}</h2>{!c.assignments.length && <Card><CardContent className="py-6 text-muted-foreground">Опубликованных заданий пока нет.</CardContent></Card>}{c.assignments.map(a => <Link className="block rounded-lg border bg-card p-5 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" key={a.id} href={`/student/assignments/${a.id}`}><span className="font-medium">{a.versions[0]?.title??a.title}</span><span className="mt-2 block text-sm text-muted-foreground">Последняя оценка: {a.submissions[0]?.score ?? '—'}/100</span></Link>)}</section>)}</main>;
}


