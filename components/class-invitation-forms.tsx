"use client";

import { useActionState,useEffect } from "react";
import {Loader2, Plus} from 'lucide-react';
import {toast} from '@/components/ui/toast';
import { acceptInvitationAction, createInvitationAction } from "@/lib/class-invitations";

export function CreateInvitationForm({ classroomId }: { classroomId: string }) {
  const [state, action, pending] = useActionState(createInvitationAction, {});
  useEffect(()=>{if(state.message)toast.add({title:state.message,type:"error"});},[state]);
  return <form action={action} className="grid gap-3 rounded-lg border bg-card p-5">
    <input type="hidden" name="classroomId" value={classroomId}/>
    <h3 className="font-semibold">Пригласить по коду</h3>
    <p className="text-sm text-muted-foreground">Создайте код и передайте его ученику лично. Ученик войдёт в аккаунт и примет приглашение.</p>
    <label className="grid gap-1 text-sm">Почта ученика (необязательно)<input type="email" name="email" className="rounded-md border bg-background px-3 py-2" placeholder="student@example.com"/></label>
    <button disabled={pending} className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">{pending?<><Loader2 className="mr-2 inline size-4 animate-spin"/>Создание…</>:"Создать код"}</button>
    {state.message && <p role="alert" className="text-destructive">{state.message}</p>}
    {state.success && <p role="status">{state.success}</p>}
    {state.code && <output className="break-all rounded border p-3 font-mono select-all" aria-label="Код приглашения">{state.code}</output>}
  </form>;
}

function AcceptInvitationForm() {
  const [state, action, pending] = useActionState(acceptInvitationAction, {});
  return <form action={action} className="grid gap-4 rounded-lg border bg-card p-5 shadow-sm">
    <div><h2 className="font-semibold">Код приглашения</h2><p className="mt-1 text-sm text-muted-foreground">Введите код, который дал преподаватель.</p></div>
    <label className="grid gap-1.5 text-sm font-medium">Код<input name="code" required autoComplete="off" className="rounded-md border bg-background px-3 py-2 font-mono font-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" /></label>
    <button disabled={pending} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50">Принять приглашение</button>
    {state.message && <p role="alert" className="text-destructive">{state.message}</p>}
    {state.success && <p role="status">{state.success}</p>}
  </form>;
}

export function JoinClassByCode({ label = "Вступить в класс" }: { label?: string }) {
  return (
    <details className="group relative shrink-0"><summary className="flex cursor-pointer list-none items-center justify-center gap-2 rounded-lg border bg-card px-4 py-2.5 text-sm font-medium shadow-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"><Plus className="size-4" aria-hidden="true" /> {label}</summary><div className="mt-3 w-full sm:absolute sm:right-0 sm:z-10 sm:w-80 sm:shadow-lg"><AcceptInvitationForm /></div></details>
  );
}
