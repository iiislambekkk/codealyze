import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { runPython } from "@/lib/python-runner";
import { grade, normalizeOutput } from "@/lib/grading";
import { feedback } from "@/lib/ai-feedback";
export const maxDuration = 300;
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
 const origin = request.headers.get("origin");
 if (!origin || origin !== new URL(request.url).origin) return Response.json({ error: "Недопустимый источник" }, { status: 403 });
 const session = await auth.api.getSession({ headers: await headers() });
 if (!session || session.user.role !== "STUDENT") return Response.json({ error: "Нет доступа" }, { status: 403 });
 if (Number(request.headers.get("content-length")) > 110000) return Response.json({ error: "Код слишком большой" }, { status: 413 });
 const parsed = z.object({ code: z.string().min(1).max(20000), mode: z.enum(["run", "submit"]) }).safeParse(await request.json().catch(() => null));
 if (!parsed.success) return Response.json({ error: "Проверьте код" }, { status: 400 });
 const { id } = await params;
 const a = await prisma.assignment.findFirst({ where: { id, published: true, classroom: { members: { some: { studentId: session.user.id } } } }, include: { tests: { orderBy: { position: "asc" } } } });
 if (!a) return Response.json({ error: "Задание недоступно" }, { status: 404 });
 if (parsed.data.mode === "submit" && a.dueAt && a.dueAt < new Date()) return Response.json({ error: "Срок сдачи истёк" }, { status: 400 });
 const reservation = await prisma.$transaction(async tx => {
   await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${session.user.id}))`;
   const recent = await tx.submission.count({ where: { studentId: session.user.id, createdAt: { gt: new Date(Date.now() - 60000) } } });
   const active = await tx.submission.count({ where: { studentId: session.user.id, status: "RUNNING", createdAt: { gt: new Date(Date.now() - 300000) } } });
   if (recent >= 3 || active) return null;
   return tx.submission.create({ data: { assignmentId: id, studentId: session.user.id, code: parsed.data.code } });
 });
 if (!reservation) return Response.json({ error: "Дождитесь проверки. Лимит: 3 запуска в минуту." }, { status: 429 });
 try {
   const tests = parsed.data.mode === "run" ? a.tests.filter(t => !t.hidden) : a.tests;
   const results: { hidden: boolean; passed: boolean; input?: string; expected?: string; exitCode?: number; stdout?: string; stderr?: string }[] = [];
   for (const t of tests) {
     const r = await runPython(parsed.data.code, t.input);
     const passed = r.exitCode === 0 && normalizeOutput(r.stdout) === normalizeOutput(t.expected);
     results.push(t.hidden ? { hidden: true, passed } : { hidden: false, passed, input: t.input, expected: t.expected, ...r });
   }
   const score = grade(results);
   const analysis = parsed.data.mode === "submit" ? await feedback(a.description, parsed.data.code, score) : "Пробный запуск по открытым тестам. Для оценки отправьте решение.";
   await prisma.submission.update({ where: { id: reservation.id }, data: { status: parsed.data.mode === "submit" ? "GRADED" : "PRACTICE", score: parsed.data.mode === "submit" ? score : null, results, feedback: analysis } });
   return Response.json({ score: parsed.data.mode === "submit" ? score : null, results, feedback: analysis });
 } catch {
   await prisma.submission.update({ where: { id: reservation.id }, data: { status: "ERROR", feedback: "Сервис выполнения недоступен. Повторите отправку." } });
   return Response.json({ error: "Сервис выполнения недоступен. Решение сохранено, оценка не выставлена." }, { status: 503 });
 }
}
