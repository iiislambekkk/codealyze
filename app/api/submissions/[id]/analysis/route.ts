import {readBlocks} from "@/lib/lesson-blocks";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { feedback, PROMPT_VERSION } from "@/lib/ai-feedback";
import type { Prisma } from "@/prisma/generated/prisma/client";

export const maxDuration = 20;

async function analysisScope(id: string): Promise<Prisma.SubmissionWhereInput | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session?.user.role === "STUDENT") return { id, studentId: session.user.id };
  if (session?.user.role === "TEACHER") {
    return { id, kind: "SUBMISSION", assignment: { classroom: { teacherId: session.user.id } } };
  }
  return null;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const where = await analysisScope((await params).id);
  if (!where) return Response.json({ error: "Нет доступа" }, { status: 403 });
  const review = await prisma.submission.findFirst({ where, select: { aiStatus: true, feedback: true, aiStartedAt: true } });
  if (!review) return Response.json({ error: "Попытка недоступна" }, { status: 404 });
  const stale = review.aiStatus === "PROCESSING" && (!review.aiStartedAt || review.aiStartedAt.getTime() <= Date.now() - 30000);
  return Response.json({ aiStatus: stale ? "UNAVAILABLE" : review.aiStatus, feedback: review.feedback }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const url = new URL(request.url);
  const host = request.headers.get("host");
  // Next.js normalizes loopback URLs to localhost. Keep the browser's host for the origin check.
  const origin = url.hostname === "localhost" && host ? `${url.protocol}//${host}` : url.origin;
  if (request.headers.get("origin") !== origin) return Response.json({ error: "Недопустимый источник" }, { status: 403 });
  const where = await analysisScope((await params).id);
  if (!where) return Response.json({ error: "Нет доступа" }, { status: 403 });
  const s = await prisma.submission.findFirst({ where, include: { version: true, assignment: {select: {classroomId:true,description:true}} } });
  if (!s) return Response.json({ error: "Попытка недоступна" }, { status: 404 });
  if (s.status !== "GRADED" && s.status !== "PRACTICE") return Response.json({ error: "Дождитесь завершения проверки" }, { status: 409 });
  if (s.aiStatus === "READY") return Response.json({ aiStatus: "READY", feedback: s.feedback });
  if (s.aiStatus === "PROCESSING" && s.aiStartedAt && s.aiStartedAt > new Date(Date.now() - 30000)) return Response.json({ aiStatus: "PROCESSING" }, { status: 202 });
  if (s.aiAttempts >= 2) return Response.json({ aiStatus: "UNAVAILABLE", error: "Лимит запросов разбора для этой попытки исчерпан" }, { status: 429 });
  if (!process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL) return Response.json({ aiStatus: "UNAVAILABLE", error: "ИИ не настроен на сервере" }, { status: 503 });
  const startedAt = new Date();
  const claimed = await prisma.submission.updateMany({
    where: { id: s.id, aiStatus: s.aiStatus, aiAttempts: s.aiAttempts, ...(s.version ? { version: { is: { rubric: s.version.rubric } } } : {}) },
    data: { aiStatus: "PROCESSING", aiStartedAt: startedAt, aiAttempts: { increment: 1 }, aiPromptVersion: PROMPT_VERSION, aiModel: process.env.OPENAI_MODEL },
  });
  if (!claimed.count) {
    const current = await prisma.submission.findUnique({ where: { id: s.id }, select: { aiStatus: true, feedback: true, aiAttempts: true } });
    if (current?.aiStatus === "READY") return Response.json({ aiStatus: "READY", feedback: current.feedback });
    if (current?.aiStatus === "PROCESSING") return Response.json({ aiStatus: "PROCESSING" }, { status: 202 });
    if (current && current.aiAttempts >= 2) return Response.json({ aiStatus: "UNAVAILABLE", error: "AI-анализ недоступен после двух попыток" }, { status: 429 });
    return Response.json({ aiStatus: "UNAVAILABLE", error: "Состояние анализа изменилось. Повторите запрос." }, { status: 503 });
  }
  const publicResults = Array.isArray(s.results) ? s.results.flatMap(item => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    return [item.hidden ? { hidden: true, passed: item.passed === true } : { hidden: false, passed: item.passed === true, kind: item.kind, input: item.input, expected: item.expected, stdout: item.stdout, stderr: item.stderr }];
  }) : [];
  try {
    const [lessons,previous]=await Promise.all([
      prisma.classroomLesson.findMany({where:{classroomId:s.assignment.classroomId,openedAt:{not:null}},select:{title:true,blocks:true}}),
      prisma.submission.findFirst({where:{assignmentId:s.assignmentId,studentId:s.studentId,kind:"SUBMISSION",status:"GRADED",versionId:s.versionId,createdAt:{lt:s.createdAt},origin:"ORIGINAL"},orderBy:{createdAt:"desc"},select:{code:true,score:true}})
    ]);
    const lesson=lessons.find(l=>readBlocks(l.blocks).some(b=>b.type==='code'&&b.assignmentId===s.assignmentId));
    const task=lesson?readBlocks(lesson.blocks).find(b=>b.type==='code'&&b.assignmentId===s.assignmentId):undefined;
    const context={lessonTitle:lesson?.title,criteria:s.version?.rubric??(task?.type==='code'?task.criteria:undefined),previousAttempt:previous?{code:previous.code.slice(0,8000),score:previous.score}:undefined};
    const result = await feedback(s.version?.description ?? s.assignment.description, s.code, s.score, publicResults,context);
    const serialized = JSON.stringify(result);
    const saved = await prisma.submission.updateMany({ where: { id: s.id, aiStatus: "PROCESSING", aiStartedAt: startedAt }, data: { feedback: serialized, aiStatus: "READY", aiStartedAt: null } });
    if (!saved.count) return Response.json({ aiStatus: "PENDING", error: "Рубрика изменилась. Запросите новый разбор." }, { status: 409 });
    return Response.json({ aiStatus: "READY", feedback: serialized });
  } catch {
    await prisma.submission.updateMany({ where: { id: s.id, aiStatus: "PROCESSING", aiStartedAt: startedAt }, data: { aiStatus: "UNAVAILABLE", aiStartedAt: null } });
    return Response.json({ aiStatus: "UNAVAILABLE", error: "ИИ-разбор недоступен. Повторите запрос позже." }, { status: 503 });
  }
}
