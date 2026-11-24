"use client";

import { useActionState } from "react";
import { acceptInvitationAction, createInvitationAction } from "@/lib/class-invitations";

export function CreateInvitationForm({ classroomId }: { classroomId: string }) {
  const [state, action, pending] = useActionState(createInvitationAction, {});
  return <form action={action} className="grid gap-3 rounded-lg border bg-card p-5">
    <input type="hidden" name="classroomId" value={classroomId}/>
    <h3 className="font-semibold">Пригласить по коду</h3>
    <p className="text-sm text-muted-foreground">Создайте код и передайте его ученику лично. Ученик войдёт в аккаунт и примет приглашение.</p>
    <label className="grid gap-1 text-sm">Почта ученика (необязательно)<input type="email" name="email" className="rounded-md border bg-background px-3 py-2" placeholder="student@example.com"/></label>
    <button disabled={pending} className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Создать код</button>
    {state.message && <p role="alert" className="text-destructive">{state.message}</p>}
    {state.success && <p role="status">{state.success}</p>}
    {state.code && <output className="break-all rounded border p-3 font-mono select-all" aria-label="Код приглашения">{state.code}</output>}
  </form>;
}

export function AcceptInvitationForm() {
  const [state, action, pending] = useActionState(acceptInvitationAction, {});
  return <form action={action} className="grid gap-3 rounded-lg border bg-card p-5">
    <h2 className="text-lg font-semibold">Вступить в класс</h2>
    <label className="grid gap-1 text-sm">Код от преподавателя<input name="code" required autoComplete="off" className="rounded-md border bg-background px-3 py-2 font-mono" /></label>
    <button disabled={pending} className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Принять приглашение</button>
    {state.message && <p role="alert" className="text-destructive">{state.message}</p>}
    {state.success && <p role="status">{state.success}</p>}
  </form>;
}
