import {StatusForm,SubmitButton} from '@/components/status-form';
import { prisma } from "@/lib/prisma";
import { revokeInvitationAction } from "@/lib/class-invitations";

export default async function ClassInvitationsList({ classroomId }: { classroomId: string }) {
  const invitations = await prisma.classInvitation.findMany({ where: { classroomId }, orderBy: { createdAt: "desc" }, take: 30, include: { acceptedBy: { select: { name: true } } } });
  if (!invitations.length) return <p className="text-sm text-muted-foreground">Приглашений пока нет.</p>;
  return <section className="grid gap-2"><h3 className="font-semibold">Приглашения</h3>{invitations.map(invitation => {
    const status = invitation.revokedAt ? "Отозвано" : invitation.acceptedAt ? `Принято: ${invitation.acceptedBy?.name ?? "ученик"}` : invitation.expiresAt <= new Date() ? "Истекло" : "Ожидает принятия";
    return <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"><span>{status} · создано {invitation.createdAt.toLocaleDateString("ru-RU")} · до {invitation.expiresAt.toLocaleDateString("ru-RU")}</span>{!invitation.revokedAt && !invitation.acceptedAt && invitation.expiresAt > new Date() && <StatusForm action={revokeInvitationAction}><input type="hidden" name="classroomId" value={classroomId}/><input type="hidden" name="invitationId" value={invitation.id}/><SubmitButton variant="outline">Отозвать</SubmitButton></StatusForm>}</div>;
  })}</section>;
}
