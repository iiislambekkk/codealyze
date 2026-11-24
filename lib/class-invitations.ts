"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-session";
import { sendEmail } from "@/lib/email";

export type InvitationResult = { code?: string; message?: string; success?: string };
const hash = (code: string) => createHash("sha256").update(code).digest("hex");

export async function createInvitationAction(_state: InvitationResult, form: FormData): Promise<InvitationResult> {
  const { user } = await requireRole("TEACHER");
  const classroomId = String(form.get("classroomId") ?? "");
  const classroom = await prisma.classroom.findFirst({ where: { id: classroomId, teacherId: user.id, archivedAt: null } });
  if (!classroom) return { message: "Класс недоступен" };
  const recipient = String(form.get("email") ?? "").trim().toLowerCase();
  if (recipient && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) return { message: "Введите корректную почту ученика" };
  const code = randomBytes(18).toString("base64url");
  const invitationId = await prisma.$transaction(async tx => {
    const invitation = await tx.classInvitation.create({ data: { classroomId, codeHash: hash(code), expiresAt: new Date(Date.now() + 7 * 86400000) } });
    await tx.auditEvent.create({ data: { actorId: user.id, resourceType: "ClassInvitation", resourceId: invitation.id, action: "CREATE", details: { classroomId } } });
    return invitation.id;
  });
  if (recipient) {
    try {
      await sendEmail(recipient, `Приглашение в класс «${classroom.name}»`, `Войдите или зарегистрируйтесь в Codalyze, затем введите код приглашения: ${code}\n\nКод действует 7 дней.`);
      await prisma.auditEvent.create({ data: { actorId: user.id, resourceType: "ClassInvitation", resourceId: invitationId, action: "EMAIL_SENT", details: { classroomId } } });
    } catch {
      await prisma.classInvitation.update({ where: { id: invitationId }, data: { revokedAt: new Date() } });
      return { message: "Не удалось отправить письмо. Приглашение отозвано; проверьте настройки Brevo." };
    }
  }
  revalidatePath(`/teacher/classes/${classroomId}`);
  return { code: recipient ? undefined : code, success: recipient ? "Приглашение отправлено на почту ученика." : "Передайте код ученику. Он показан только сейчас и действует 7 дней." };
}

export async function revokeInvitationAction(form: FormData) {
  const { user } = await requireRole("TEACHER");
  const classroomId = String(form.get("classroomId") ?? "");
  const invitationId = String(form.get("invitationId") ?? "");
  await prisma.$transaction(async tx => {
    const invitation = await tx.classInvitation.findFirst({ where: { id: invitationId, classroomId, classroom: { teacherId: user.id } } });
    if (!invitation) throw new Error("Приглашение недоступно");
    const result = await tx.classInvitation.updateMany({ where: { id: invitationId, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
    if (result.count) await tx.auditEvent.create({ data: { actorId: user.id, resourceType: "ClassInvitation", resourceId: invitationId, action: "REVOKE", details: { classroomId } } });
  });
  revalidatePath(`/teacher/classes/${classroomId}`);
}

export async function acceptInvitationAction(_state: InvitationResult, form: FormData): Promise<InvitationResult> {
  const { user } = await requireRole("STUDENT");
  const code = String(form.get("code") ?? "").trim();
  if (!/^[A-Za-z0-9_-]{24}$/.test(code)) return { message: "Неверный код приглашения" };
  const invitation = await prisma.classInvitation.findUnique({ where: { codeHash: hash(code) }, select: { id: true, classroomId: true, acceptedById: true, revokedAt: true } });
  if (!invitation) return { message: "Приглашение недоступно или истекло" };
  if (invitation.acceptedById === user.id && !invitation.revokedAt) {
    const active = await prisma.membership.findFirst({ where: { classroomId: invitation.classroomId, studentId: user.id, archivedAt: null, classroom: { archivedAt: null } } });
    return active ? { success: "Вы уже приняли это приглашение" } : { message: "Доступ к классу закрыт" };
  }
  const outcome = await prisma.$transaction(async tx => {
    const membership = await tx.membership.findUnique({ where: { classroomId_studentId: { classroomId: invitation.classroomId, studentId: user.id } } });
    if (membership?.archivedAt) return "closed";
    const claimed = await tx.classInvitation.updateMany({ where: { id: invitation.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() }, classroom: { archivedAt: null } }, data: { acceptedAt: new Date(), acceptedById: user.id } });
    if (!claimed.count) return "expired";
    if (!membership) await tx.membership.upsert({ where: { classroomId_studentId: { classroomId: invitation.classroomId, studentId: user.id } }, create: { classroomId: invitation.classroomId, studentId: user.id }, update: {} });
    await tx.auditEvent.create({ data: { actorId: user.id, resourceType: "ClassInvitation", resourceId: invitation.id, action: "ACCEPT", details: { classroomId: invitation.classroomId } } });
    return "accepted";
  });
  if (outcome === "closed") return { message: "Доступ к этому классу был закрыт. Обратитесь к преподавателю." };
  if (outcome === "expired") return { message: "Приглашение недоступно или истекло" };
  revalidatePath("/student");
  revalidatePath(`/teacher/classes/${invitation.classroomId}`);
  return { success: "Вы вступили в класс" };
}
