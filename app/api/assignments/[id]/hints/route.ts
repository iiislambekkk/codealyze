import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const maxDuration = 20;
const body = z.object({ level: z.number().int().min(1).max(3), code: z.string().max(20000) });

async function access(id: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "STUDENT") return null;
  const assignment = await prisma.assignment.findFirst({ where: { id, published: true, archivedAt: null, classroom: { archivedAt: null, members: { some: { studentId: session.user.id, archivedAt: null } } } }, select: { publishedVersionId: true } });
  if (!assignment?.publishedVersionId) return null;
  const version = await prisma.assignmentVersion.findFirst({ where: { id: assignment.publishedVersionId, assignmentId: id }, select: { title: true, description: true } });
  return version ? { studentId: session.user.id, version } : null;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await access(id);
  if (!user) return Response.json({ error: "Задание недоступно" }, { status: 404 });
  const hints = await prisma.studentHint.findMany({ where: { assignmentId: id, studentId: user.studentId }, orderBy: { level: "asc" }, select: { level: true, content: true } });
  return Response.json({ hints });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Недопустимый источник" }, { status: 403 });
  const { id } = await params;
  const user = await access(id);
  if (!user) return Response.json({ error: "Задание недоступно" }, { status: 404 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Некорректный запрос" }, { status: 400 });
  const previous = await prisma.studentHint.findMany({ where: { assignmentId: id, studentId: user.studentId }, orderBy: { level: "asc" }, select: { level: true, content: true } });
  const existing = previous.find(h => h.level === parsed.data.level);
  if (existing) return Response.json({ hint: existing });
  if (parsed.data.level !== previous.length + 1) return Response.json({ error: "Открывайте подсказки по порядку" }, { status: 409 });
  if (!process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL) return Response.json({ error: "Подсказки сейчас недоступны" }, { status: 503 });
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST", signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: process.env.OPENAI_MODEL, max_completion_tokens: 160, messages: [
      { role: "system", content: "Дай одну короткую подсказку к задаче по Python. Подсказка должна быть конкретной для этой задачи и текущего кода ученика. Не пиши готовое решение или код. Уровень 1 — мягкий намёк, уровень 2 — более конкретное направление, уровень 3 — ключевая идея без полного алгоритма. Отвечай на языке задачи." },
      { role: "user", content: JSON.stringify({ ...user.version, code: parsed.data.code.slice(0, 16000), level: parsed.data.level, previous }) },
    ] }),
  }).catch(() => null);
  if (!response?.ok) return Response.json({ error: "Подсказки сейчас недоступны" }, { status: 503 });
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) return Response.json({ error: "Пустая подсказка" }, { status: 503 });
  const hint = await prisma.studentHint.upsert({ where: { assignmentId_studentId_level: { assignmentId: id, studentId: user.studentId, level: parsed.data.level } }, create: { assignmentId: id, studentId: user.studentId, level: parsed.data.level, content: content.slice(0, 1000) }, update: {}, select: { level: true, content: true } });
  return Response.json({ hint });
}
