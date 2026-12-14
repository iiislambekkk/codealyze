import { Prisma } from "@/prisma/generated/prisma/client";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

async function context(id: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "STUDENT") return null;
  const assignment = await prisma.assignment.findFirst({ where: { id, published: true, archivedAt: null, classroom: { archivedAt: null, members: { some: { studentId: session.user.id, archivedAt: null } } } }, select: { id: true } });
  return assignment ? { studentId: session.user.id, assignmentId: id } : null;
}
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const key = await context((await params).id);
  if (!key) return Response.json({ error: "Недоступно" }, { status: 404 });
  return Response.json(await prisma.studentDraft.findUnique({ where: { assignmentId_studentId: key }, select: { code: true, revision: true, updatedAt: true } }));
}
const input = z.object({ code: z.string().max(20000), revision: z.number().int().nonnegative() });
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Недопустимый источник" }, { status: 403 });
  const key = await context((await params).id);
  if (!key) return Response.json({ error: "Недоступно" }, { status: 404 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Проверьте код" }, { status: 400 });
  const { code, revision } = parsed.data;
  if (revision === 0) {
    try {
      await prisma.studentDraft.create({ data: { ...key, code } });
      return Response.json({ code, revision: 1 });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    }
  } else {
    const updated = await prisma.studentDraft.updateMany({ where: { ...key, revision }, data: { code, revision: { increment: 1 } } });
    if (updated.count) return Response.json({ code, revision: revision + 1 });
  }
  const current = await prisma.studentDraft.findUnique({ where: { assignmentId_studentId: key }, select: { code: true, revision: true, updatedAt: true } });
  return Response.json({ error: "Черновик изменён в другой вкладке", current }, { status: 409 });
}
