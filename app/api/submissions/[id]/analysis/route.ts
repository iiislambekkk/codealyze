import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { feedback, PROMPT_VERSION } from "@/lib/ai-feedback";

export const maxDuration = 20;
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "???????????? ????????" }, { status: 403 });
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "STUDENT") return Response.json({ error: "??? ???????" }, { status: 403 });
  const s = await prisma.submission.findFirst({ where: { id: (await params).id, studentId: session.user.id }, include: { version: true } });
  if (!s) return Response.json({ error: "??????? ??????????" }, { status: 404 });
  if (s.status !== "GRADED" || s.kind !== "SUBMISSION" || s.score === null) {
    console.warn("[submission analysis] ineligible submission", {
      submissionId: s.id,
      status: s.status,
      kind: s.kind,
      hasScore: s.score !== null,
      aiStatus: s.aiStatus,
    });
    return Response.json({ error: "Анализ доступен только для проверенной сдачи с оценкой" }, { status: 409 });
  }
  if (s.aiStatus === "READY") return Response.json({ aiStatus: "READY", feedback: s.feedback });
  if (s.aiStatus === "PROCESSING" && s.aiStartedAt && s.aiStartedAt > new Date(Date.now() - 30000)) return Response.json({ aiStatus: "PROCESSING" }, { status: 202 });
  if (s.aiAttempts >= 2) return Response.json({ aiStatus: "UNAVAILABLE", error: "????? ???????? ??????? ????????" }, { status: 429 });
  if (!process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL) return Response.json({ aiStatus: "UNAVAILABLE", error: "AI ?? ????????" }, { status: 503 });
  const claimed = await prisma.submission.updateMany({ where: { id: s.id, aiStatus: s.aiStatus, aiAttempts: { lt: 2 } }, data: { aiStatus: "PROCESSING", aiStartedAt: new Date(), aiAttempts: { increment: 1 }, aiPromptVersion: PROMPT_VERSION, aiModel: process.env.OPENAI_MODEL } });
  if (!claimed.count) {
    const current = await prisma.submission.findUnique({ where: { id: s.id }, select: { aiStatus: true, feedback: true, aiAttempts: true } });
    if (current?.aiStatus === "READY") return Response.json({ aiStatus: "READY", feedback: current.feedback });
    if (current?.aiStatus === "PROCESSING") return Response.json({ aiStatus: "PROCESSING" }, { status: 202 });
    if (current && current.aiAttempts >= 2) return Response.json({ aiStatus: "UNAVAILABLE", error: "AI-анализ недоступен после двух попыток" }, { status: 429 });
    return Response.json({ aiStatus: "UNAVAILABLE", error: "Состояние анализа изменилось. Повторите запрос." }, { status: 503 });
  }
  const publicResults = Array.isArray(s.results) ? s.results.map((item) => { const r = item as Record<string, unknown>; return r.hidden ? { hidden: true, passed: r.passed === true } : { hidden: false, passed: r.passed === true, kind: r.kind, input: r.input, expected: r.expected, stdout: r.stdout, stderr: r.stderr }; }) : [];
  try {
    const result = await feedback(s.version?.description ?? "", s.code, s.score, publicResults);
    const serialized = JSON.stringify(result);
    await prisma.submission.update({ where: { id: s.id }, data: { feedback: serialized, aiStatus: "READY", aiStartedAt: null } });
    return Response.json({ aiStatus: "READY", feedback: serialized });
  } catch {
    await prisma.submission.updateMany({ where: { id: s.id, aiStatus: "PROCESSING" }, data: { aiStatus: "UNAVAILABLE", aiStartedAt: null } });
    return Response.json({ aiStatus: "UNAVAILABLE", error: "AI-?????? ??????????. ????????? ??????." }, { status: 503 });
  }
}
