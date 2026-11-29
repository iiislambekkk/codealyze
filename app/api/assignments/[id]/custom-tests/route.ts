import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { runPythonBatch } from "@/lib/python-runner";
import { normalizeOutput } from "@/lib/grading";

export const maxDuration = 90;
const testSchema = z.object({ input: z.string().max(2000), expected: z.string().max(2000) });
const saveSchema = z.object({ tests: z.array(testSchema).max(5) });
const runSchema = z.object({ code: z.string().min(1).max(20000) });

async function context(id: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "STUDENT") return null;
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { mustChangePassword: true } });
  if (user?.mustChangePassword) return null;
  const assignment = await prisma.assignment.findFirst({ where: { id, published: true, archivedAt: null, classroom: { archivedAt: null, members: { some: { studentId: session.user.id, archivedAt: null } } } }, select: { id: true } });
  return assignment ? { assignmentId: id, studentId: session.user.id } : null;
}

function sameOrigin(request: Request) {
  return request.headers.get("origin") === new URL(request.url).origin;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const key = await context((await params).id);
  if (!key) return Response.json({ error: "Задание недоступно" }, { status: 404 });
  const tests = await prisma.customTest.findMany({ where: key, orderBy: { position: "asc" }, select: { input: true, expected: true } });
  return Response.json({ tests });
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return Response.json({ error: "Недопустимый источник" }, { status: 403 });
  const key = await context((await params).id);
  if (!key) return Response.json({ error: "Задание недоступно" }, { status: 404 });
  if (Number(request.headers.get("content-length")) > 22000) return Response.json({ error: "Слишком большой запрос" }, { status: 413 });
  const parsed = saveSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Можно сохранить до пяти тестов; каждое поле — до 2000 символов" }, { status: 400 });
  await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key.studentId}), hashtext(${key.assignmentId}))`;
    await tx.customTest.deleteMany({ where: key });
    if (parsed.data.tests.length) await tx.customTest.createMany({ data: parsed.data.tests.map((test, position) => ({ ...key, ...test, position })) });
  });
  return Response.json({ tests: parsed.data.tests });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return Response.json({ error: "Недопустимый источник" }, { status: 403 });
  const key = await context((await params).id);
  if (!key) return Response.json({ error: "Задание недоступно" }, { status: 404 });
  if (Number(request.headers.get("content-length")) > 22000) return Response.json({ error: "Слишком большой запрос" }, { status: 413 });
  const parsed = runSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Проверьте код" }, { status: 400 });
  const reservation = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key.studentId}))`;
    const now = new Date();
    const minute = new Date(now.getTime() - 60000);
    const day = new Date(now.getTime() - 86400000);
    const [customMinute, customDay, ordinaryMinute, ordinaryDay] = await Promise.all([
      tx.customTestRun.count({ where: { studentId: key.studentId, createdAt: { gt: minute } } }),
      tx.customTestRun.count({ where: { studentId: key.studentId, createdAt: { gt: day } } }),
      tx.submission.count({ where: { studentId: key.studentId, createdAt: { gt: minute } } }),
      tx.submission.count({ where: { studentId: key.studentId, createdAt: { gt: day } } }),
    ]);
    if (customMinute + ordinaryMinute >= 3 || customDay + ordinaryDay >= 30) return null;
    const tests = await tx.customTest.findMany({ where: key, orderBy: { position: "asc" }, select: { input: true, expected: true } });
    if (!tests.length) return [];
    await tx.customTestRun.create({ data: { studentId: key.studentId } });
    return tests;
  });
  if (reservation === null) return Response.json({ error: "Достигнут лимит запусков. Повторите позже." }, { status: 429 });
  if (!reservation.length) return Response.json({ error: "Сначала сохраните хотя бы один тест" }, { status: 400 });
  try {
    const outputs = await runPythonBatch(parsed.data.code, reservation.map(test => test.input));
    if (outputs.length !== reservation.length) throw new Error("Sandbox returned incomplete results");
    const results = [];
    for (const [index, test] of reservation.entries()) {
      const output = outputs[index];
      const kind = output.outputLimitExceeded ? "output_limit" : output.exitCode === 124 ? "timeout" : output.exitCode === 0 ? "ok" : "runtime_error";
      results.push({ input: test.input, expected: test.expected, stdout: output.stdout, stderr: output.stderr, passed: kind === "ok" && normalizeOutput(output.stdout) === normalizeOutput(test.expected), kind });
    }
    return Response.json({ results });
  } catch {
    return Response.json({ error: "Сервис запуска временно недоступен. Попробуйте позже." }, { status: 503 });
  }
}
