import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-session";
import { createStudent, saveAssignment } from "@/lib/course-actions";
import { CourseForm } from "@/components/course-form";
import { Area, Field } from "@/components/course-fields";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
 const { user } = await requireRole("TEACHER"); const { id } = await params;
 const c = await prisma.classroom.findFirst({ where: { id, teacherId: user.id }, include: { members: { include: { student: true } }, assignments: true } });
 if (!c) notFound();
 return <main className="mx-auto grid w-full max-w-5xl gap-6"><Link href="/teacher">← Все классы</Link><h1 className="text-3xl">{c.name}</h1><h2 className="text-xl">Учащиеся</h2>{c.members.map(m => <p key={m.studentId}>{m.student.name} · {m.student.email}</p>)}<CourseForm action={createStudent} label="Создать аккаунт учащегося"><input type="hidden" name="classroomId" value={id} /><Field name="name" label="Имя" /><Field name="email" label="Почта для входа" type="email" /><Field name="password" label="Пароль (от 12 символов; передайте учащемуся)" type="password" /></CourseForm><h2 className="text-xl">Задания</h2>{c.assignments.map(a => <Link key={a.id} className="rounded-lg border p-4" href={`/teacher/assignments/${a.id}`}>{a.title} · {a.published ? "Опубликовано" : "Черновик"}</Link>)}<CourseForm action={saveAssignment} label="Создать черновик"><input type="hidden" name="classroomId" value={id} /><Field name="title" label="Название" /><Area name="description" label="Условие (stdin → stdout)" /><Area name="starterCode" label="Начальный Python-код" /><Field name="dueAt" label="Срок ISO с часовым поясом (необязательно)" required={false} /><p>Например: 2026-12-01T18:00:00+05:00. От 1 до 10 тестов, хотя бы один открытый.</p><Area name="tests" label="Тест-кейсы JSON" value={'[{"input":"2 3\\n","expected":"5\\n","hidden":false},{"input":"-1 1\\n","expected":"0\\n","hidden":true}]'} /></CourseForm></main>;
}
