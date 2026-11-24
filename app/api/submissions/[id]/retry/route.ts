import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const maxDuration = 15;
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Недопустимый источник" }, { status: 403 });
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "STUDENT") return Response.json({ error: "Нет доступа" }, { status: 403 });
  const id = (await params).id;
  const result = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${session.user.id}))`;
    const s = await tx.submission.findFirst({ where: { id, studentId: session.user.id } });
    if (!s || s.status !== "ERROR" || s.retryCount >= 2 || !["infrastructure", "interrupted"].includes(s.failureKind ?? "")) return null;
    if (await tx.submission.count({ where: { studentId: session.user.id, status: { in: ["QUEUED", "RUNNING"] } } })) return null;
    const changed = await tx.submission.updateMany({ where: { id, status: "ERROR", retryCount: { lt: 2 }, failureKind: { in: ["infrastructure", "interrupted"] } }, data: { status: "QUEUED", retryCount: { increment: 1 }, leaseToken: null, leaseExpiresAt: new Date(Date.now() + 120000), failureKind: null, completedAt: null, lastActivityAt: new Date() } });
    return changed.count ? { id, status: "QUEUED" } : null;
  });
  return result ? Response.json(result, { status: 202 }) : Response.json({ error: "Повторная проверка недоступна" }, { status: 409 });
}
