import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const maxDuration = 20;
const body = z.object({ message: z.string().trim().min(1).max(2000), code: z.string().max(20000), attemptId: z.string().optional() });

async function context(request: Request, id: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "STUDENT") return null;
  const assignment = await prisma.assignment.findFirst({
    where: { id, published: true, archivedAt: null, classroom: { archivedAt: null, members: { some: { studentId: session.user.id, archivedAt: null } } } },
    select: { publishedVersionId: true },
  });
  if (!assignment?.publishedVersionId) return null;
  const version = await prisma.assignmentVersion.findFirst({ where: { id: assignment.publishedVersionId, assignmentId: id }, select: { title: true, description: true } });
  return version ? { studentId: session.user.id, version } : null;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await context(request, id);
  if (!access) return Response.json({ error: "Задание недоступно" }, { status: 404 });
  const attemptId = new URL(request.url).searchParams.get("attemptId");
  if (attemptId && !await prisma.submission.findFirst({ where: { id: attemptId, assignmentId: id, studentId: access.studentId }, select: { id: true } })) return Response.json({ error: "Attempt not found" }, { status: 404 });
  const messages = await prisma.studentChatMessage.findMany({ where: { assignmentId: id, studentId: access.studentId, attemptId }, orderBy: { createdAt: "asc" }, take: 100, select: { id: true, role: true, content: true } });
  return Response.json({ messages });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Недопустимый источник" }, { status: 403 });
  const { id } = await params;
  const access = await context(request, id);
  if (!access) return Response.json({ error: "Задание недоступно" }, { status: 404 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Проверьте сообщение и код" }, { status: 400 });
  const attempt = parsed.data.attemptId ? await prisma.submission.findFirst({ where: { id: parsed.data.attemptId, assignmentId: id, studentId: access.studentId }, select: { id: true, code: true } }) : null;
  if (parsed.data.attemptId && !attempt) return Response.json({ error: "Attempt not found" }, { status: 404 });
  if (!process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL) return Response.json({ error: "AI сейчас недоступен" }, { status: 503 });
  const recentCount = await prisma.studentChatMessage.count({ where: { studentId: access.studentId, role: "user", createdAt: { gt: new Date(Date.now() - 3600000) } } });
  if (recentCount >= 20) return Response.json({ error: "Достигнут лимит сообщений за час" }, { status: 429 });
  const history = await prisma.studentChatMessage.findMany({ where: { assignmentId: id, studentId: access.studentId, attemptId: attempt?.id ?? null }, orderBy: { createdAt: "desc" }, take: 12, select: { role: true, content: true } });
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST", signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: process.env.OPENAI_MODEL, max_completion_tokens: 500, messages: [
      { role: "system", content: "Ты помощник ученика по Python. Тебе доступны условие задачи и текущий код ученика. Помогай вопросами, объяснением ошибок и небольшими подсказками. Не давай готовое решение, полный код или пошаговый алгоритм целиком, даже если ученик просит. Отвечай на языке ученика." },
      { role: "system", content: JSON.stringify({ title: access.version.title, description: access.version.description.slice(0, 8000), currentCode: (attempt?.code ?? parsed.data.code).slice(0, 16000) }) },
      ...history.reverse().map(message => ({ role: message.role, content: message.content })),
      { role: "user", content: parsed.data.message },
    ] }),
  }).catch(() => null);
  if (!response?.ok) return Response.json({ error: "AI сейчас недоступен" }, { status: 503 });
  const data = await response.json();
  const answer = data.choices?.[0]?.message?.content;
  if (typeof answer !== "string" || !answer.trim()) return Response.json({ error: "Пустой ответ AI" }, { status: 503 });
  await prisma.$transaction([
    prisma.studentChatMessage.create({ data: { assignmentId: id, studentId: access.studentId, attemptId: attempt?.id ?? null, role: "user", content: parsed.data.message } }),
    prisma.studentChatMessage.create({ data: { assignmentId: id, studentId: access.studentId, attemptId: attempt?.id ?? null, role: "assistant", content: answer.slice(0, 5000) } }),
  ]);
  return Response.json({ answer: answer.slice(0, 5000) });
}
