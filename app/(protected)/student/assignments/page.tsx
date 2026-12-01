import {readBlocks} from '@/lib/lesson-blocks';
import {gradeState} from '@/lib/gradebook';
import Link from 'next/link';
import { ArrowRight, Plus } from 'lucide-react';
import { AcceptInvitationForm } from '@/components/class-invitation-forms';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/auth-session';

export default async function Page() {
  const { user } = await requireRole('STUDENT');
  const classes = await prisma.classroom.findMany({
    where: { archivedAt: null, members: { some: { studentId: user.id, archivedAt: null } } },
    include: { lessons:{select:{blocks:true}}, assignments: { where: { published: true, archivedAt: null }, include: {
      versions: { where: { publishedAt: { not: null } }, orderBy: { number: 'desc' }, take: 1 },
      gradeEntries:{where:{studentId:user.id},select:{overrideScore:true,overrideVersion:true}},
      submissions: { where: { studentId: user.id, kind: 'SUBMISSION' }, select:{status:true,score:true,createdAt:true,origin:true,version:{select:{number:true}}} },
    } } },
  });
  const standalone=classes.map(c=>{const ids=new Set(c.lessons.flatMap(l=>readBlocks(l.blocks).flatMap(b=>b.type==='code'&&b.assignmentId?[b.assignmentId]:[])));return {...c,assignments:c.assignments.filter(a=>!ids.has(a.id))};});
  return <main className="mx-auto grid w-full max-w-6xl gap-8 pb-12">
    <header className="flex flex-col gap-5 border-b pb-7 sm:flex-row sm:items-end sm:justify-between">
      <div><h1 className="text-3xl font-semibold tracking-tight">Отдельные задания</h1><p className="mt-2 text-sm text-muted-foreground">Задания вне учебных программ. Основные задачи проходите в уроках.</p></div>
      <details className="group relative shrink-0"><summary className="flex cursor-pointer list-none items-center justify-center gap-2 rounded-lg border bg-card px-4 py-2.5 text-sm font-medium shadow-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"><Plus className="size-4" aria-hidden="true" /> Вступить в класс</summary><div className="mt-3 w-full sm:absolute sm:right-0 sm:z-10 sm:w-80 sm:shadow-lg"><AcceptInvitationForm /></div></details>
    </header>

    {!classes.length && <section className="rounded-lg border bg-card p-6"><h2 className="font-semibold">Пока нет классов</h2><p className="mt-2 text-sm text-muted-foreground">Попросите преподавателя прислать код приглашения и нажмите «Вступить в класс».</p></section>}

    {standalone.map((classroom) => <section className="grid gap-4" key={classroom.id} aria-labelledby={`class-${classroom.id}`}>
      <div className="flex items-baseline justify-between gap-3"><h2 id={`class-${classroom.id}`} className="text-xl font-semibold tracking-tight">{classroom.name}</h2><span className="text-sm text-muted-foreground">{classroom.assignments.length} заданий</span></div>
      {!classroom.assignments.length ? <div className="rounded-xl border border-dashed bg-card px-6 py-8 text-sm text-muted-foreground">Отдельных заданий нет. Перейдите в «Мои программы», чтобы продолжить уроки.</div> : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{classroom.assignments.map((assignment) => {
        const score = gradeState(assignment.submissions,assignment.gradeEntries[0]?.overrideScore,assignment.gradeEntries[0]?.overrideVersion).score;
        return <Link className="group flex min-h-44 flex-col justify-between rounded-xl border bg-card p-5 transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" key={assignment.id} href={`/student/assignments/${assignment.id}`}>
          <div><span className="inline-flex rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">{score == null ? 'Можно начать' : 'Проверено'}</span><h3 className="mt-4 line-clamp-2 text-lg font-semibold leading-snug">{assignment.versions[0]?.title ?? assignment.title}</h3></div>
          <div className="mt-5 flex items-center justify-between gap-3 border-t pt-4"><span className="text-sm text-muted-foreground">{score == null ? 'Открыть задание' : <>Оценка <strong className="font-semibold text-foreground tabular-nums">{score}/100</strong></>}</span><ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" aria-hidden="true" /></div>
        </Link>;
      })}</div>}
    </section>)}
  </main>;
}
