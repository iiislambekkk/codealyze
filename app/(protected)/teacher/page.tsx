import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-session";
import { createClass } from "@/lib/course-actions";
import { CourseForm } from "@/components/course-form";
import { Field } from "@/components/course-fields";
export default async function Page() {
 const { user } = await requireRole("TEACHER");
 const classes = await prisma.classroom.findMany({ where: { teacherId: user.id }, include: { _count: { select: { members: true, assignments: true } } } });
 return <main className="mx-auto grid w-full max-w-5xl gap-6"><h1 className="text-3xl font-semibold">Мои классы</h1><CourseForm action={createClass} label="Создать класс"><Field name="name" label="Название класса" /></CourseForm>{!classes.length && <p>Создайте первый класс.</p>}{classes.map(c => <Link className="rounded-xl border p-6" key={c.id} href={`/teacher/classes/${c.id}`}>{c.name} · Учащихся: {c._count.members} · Заданий: {c._count.assignments}</Link>)}</main>;
}
