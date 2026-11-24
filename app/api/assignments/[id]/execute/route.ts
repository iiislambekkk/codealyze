import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const maxDuration = 15;
const body = z.object({ code: z.string().min(1).max(20000), mode: z.enum(["run", "submit"]), requestKey: z.uuid() });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Недопустимый источник" }, { status: 403 });
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "STUDENT") return Response.json({ error: "Нет доступа" }, { status: 403 });
  const account = await prisma.user.findUnique({ where: { id: session.user.id }, select: { mustChangePassword: true } });
  if (account?.mustChangePassword) return Response.json({ error: "Сначала смените пароль" }, { status: 403 });
  if (Number(request.headers.get("content-length")) > 110000) return Response.json({ error: "Код слишком большой" }, { status: 413 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Проверьте код" }, { status: 400 });
  const { id } = await params;
  const existing = await prisma.submission.findUnique({ where: { requestKey: parsed.data.requestKey } });
  if (existing) return existing.studentId === session.user.id && existing.assignmentId === id && existing.code === parsed.data.code && existing.kind === (parsed.data.mode === "run" ? "PRACTICE" : "SUBMISSION")
    ? Response.json({ id: existing.id, status: existing.status }) : Response.json({ error: "Ключ занят" }, { status: 409 });
  const assignment = await prisma.assignment.findFirst({ where: { id, published: true, archivedAt: null, classroom: { archivedAt: null, members: { some: { studentId: session.user.id, archivedAt: null } } } }, select: { dueAt: true, publishedVersionId: true } });
  if (!assignment) return Response.json({ error: "Задание недоступно" }, { status: 404 });
  const version = assignment.publishedVersionId ? await prisma.assignmentVersion.findFirst({ where: { id: assignment.publishedVersionId, assignmentId: id }, select: { id: true, dueAt: true } }) : null;
  if (!version) return Response.json({ error: "Версия задания отсутствует" }, { status: 409 });
  const extension = parsed.data.mode === "submit" ? await prisma.deadlineExtension.findUnique({ where: { assignmentId_studentId: { assignmentId: id, studentId: session.user.id } }, select: { dueAt: true } }) : null;
  if (parsed.data.mode === "submit" && (extension?.dueAt ?? version.dueAt) && (extension?.dueAt ?? version.dueAt)! < new Date()) return Response.json({ error: "Срок сдачи истёк" }, { status: 400 });
  const outcome = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${session.user.id}))`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(2147483647)`;
    const now = new Date();
    await tx.submission.updateMany({ where: { status: { in: ["QUEUED", "RUNNING"] }, leaseExpiresAt: { lt: now } }, data: { status: "ERROR", failureKind: "interrupted", completedAt: now } });
    const duplicate = await tx.submission.findUnique({ where: { requestKey: parsed.data.requestKey } });
    if (duplicate) return { id: duplicate.id, status: duplicate.status };
    const recent = await tx.submission.count({ where: { studentId: session.user.id, createdAt: { gt: new Date(now.getTime() - 60000) } } });
    const daily = await tx.submission.count({ where: { studentId: session.user.id, createdAt: { gt: new Date(now.getTime() - 86400000) } } });
    const globalDaily = await tx.submission.count({ where: { createdAt: { gt: new Date(now.getTime() - 86400000) } } });
    const active = await tx.submission.count({ where: { status: { in: ["QUEUED", "RUNNING"] } } });
    if (recent >= 3 || daily >= 30 || globalDaily >= 500 || active >= 10) return null;
    const created = await tx.submission.create({ data: { assignmentId: id, studentId: session.user.id, code: parsed.data.code, kind: parsed.data.mode === "run" ? "PRACTICE" : "SUBMISSION", versionId: version.id, status: "QUEUED", requestKey: parsed.data.requestKey, leaseExpiresAt: new Date(now.getTime() + 120000) } });
    return { id: created.id, status: created.status };
  });
  return outcome ? Response.json(outcome, { status: 202 }) : Response.json({ error: "Достигнут лимит запусков. Повторите позже." }, { status: 429 });
}
