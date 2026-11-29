import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { runPythonBatch } from "@/lib/python-runner";
import { grade, normalizeOutput } from "@/lib/grading";

export const maxDuration = 300;
type Result = { hidden: boolean; passed: boolean; kind?: string; input?: string; expected?: string; stdout?: string; stderr?: string };
async function owned(id: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "STUDENT") return null;
  return prisma.submission.findFirst({ where: { id, studentId: session.user.id }, include: { version: true } });
}
function publicState(s: NonNullable<Awaited<ReturnType<typeof owned>>>) {
  const tests = Array.isArray(s.version?.tests) ? s.version.tests as { hidden?: boolean }[] : [];
  const total = s.kind === "PRACTICE" ? tests.filter(test => !test.hidden).length : tests.length;
  return { id: s.id, status: s.status, score: s.score, results: s.results, feedback: s.feedback, aiStatus: s.aiStatus, failureKind: s.failureKind, completed: Array.isArray(s.results) ? s.results.length : 0, total, mode: s.kind === "PRACTICE" ? "run" : "submit" };
}
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await owned((await params).id);
  if (s && (s.status === "QUEUED" || s.status === "RUNNING") && s.leaseExpiresAt && s.leaseExpiresAt < new Date()) {
    await prisma.submission.updateMany({ where: { id: s.id, status: { in: ["QUEUED", "RUNNING"] }, leaseExpiresAt: { lt: new Date() } }, data: { status: "ERROR", failureKind: "interrupted", completedAt: new Date(), leaseToken: null } });
    return Response.json({ ...publicState(s), status: "ERROR", failureKind: "interrupted" });
  }
  return s ? Response.json(publicState(s)) : Response.json({ error: "Попытка недоступна" }, { status: 404 });
}
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Недопустимый источник" }, { status: 403 });
  const s = await owned((await params).id);
  if (!s) return Response.json({ error: "Попытка недоступна" }, { status: 404 });
  if (s.status !== "QUEUED" && s.status !== "RUNNING") return Response.json(publicState(s));
  if (!s.version) return Response.json({ error: "Версия задания отсутствует" }, { status: 409 });
  const allTests = s.version.tests as { input: string; expected: string; hidden: boolean }[];
  const tests = s.kind === "PRACTICE" ? allTests.filter(t => !t.hidden) : allTests;
  const previous = Array.isArray(s.results) ? s.results as Result[] : [];
  if (!tests.length || previous.length > tests.length) return Response.json({ error: "Некорректные тесты" }, { status: 409 });
  if (previous.length === tests.length) {
    const score = s.kind === "SUBMISSION" ? grade(previous) : null;
    await prisma.submission.updateMany({ where: { id: s.id, status: { in: ["QUEUED", "RUNNING"] } }, data: { status: s.kind === "SUBMISSION" ? "GRADED" : "PRACTICE", score, completedAt: new Date(), leaseToken: null, leaseExpiresAt: null } });
    return Response.json({ ...(publicState(s)), status: s.kind === "SUBMISSION" ? "GRADED" : "PRACTICE", score });
  }
  const token = crypto.randomUUID();
  const claimed = await prisma.submission.updateMany({ where: { id: s.id, status: { in: ["QUEUED", "RUNNING"] }, leaseExpiresAt: { gt: new Date() }, leaseToken: null }, data: { status: "RUNNING", leaseToken: token, leaseExpiresAt: new Date(Date.now() + 180000), lastActivityAt: new Date() } });
  if (!claimed.count) return Response.json({ ...(publicState(s)), busy: true }, { status: 202 });
  try {
    const remaining = tests.slice(previous.length);
    const outputs = await runPythonBatch(s.code, remaining.map(test => test.input));
    if (outputs.length !== remaining.length) throw new Error("Sandbox returned incomplete results");
    const results: Result[] = [...previous, ...remaining.map((test, index) => {
      const output = outputs[index];
      const kind = output.outputLimitExceeded ? "output_limit" : output.exitCode === 124 ? "timeout" : output.exitCode === 0 ? "ok" : output.stderr.includes("MemoryError") ? "memory_limit" : output.exitCode === -9 ? "terminated" : "runtime_error";
      const passed = kind === "ok" && normalizeOutput(output.stdout) === normalizeOutput(test.expected);
      return test.hidden ? { hidden: true, passed } : { hidden: false, passed, kind: passed ? "ok" : kind === "ok" ? "wrong_answer" : kind, input: test.input, expected: test.expected, stdout: output.stdout, stderr: output.stderr };
    })];
    const score = s.kind === "SUBMISSION" ? grade(results) : null;
    const status = s.kind === "SUBMISSION" ? "GRADED" : "PRACTICE";
    const updated = await prisma.submission.updateMany({ where: { id: s.id, leaseToken: token, status: "RUNNING" }, data: { status, score, results, leaseToken: null, leaseExpiresAt: null, completedAt: new Date(), lastActivityAt: new Date() } });
    if (!updated.count) throw new Error("Submission lease expired");
    return Response.json({ id: s.id, status, score, results, completed: results.length, total: tests.length });
  } catch (error) {
    console.error("[submission sandbox] test execution failed", { submissionId: s.id, testIndex: previous.length, error });
    await prisma.submission.updateMany({ where: { id: s.id, leaseToken: token }, data: { status: "ERROR", failureKind: "infrastructure", leaseToken: null, leaseExpiresAt: null, completedAt: new Date() } });
    return Response.json({ id: s.id, status: "ERROR", error: "Сервис проверки недоступен. Решение сохранено." }, { status: 503 });
  }
}
