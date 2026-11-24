"use client";
import {useActionState} from "react";
import {publishAssignment} from "@/lib/assignment-builder-actions";
export function PublishButton({id}:{id:string}){const [state,action,pending]=useActionState(publishAssignment,{});return <form action={action} className="grid gap-2"><input type="hidden" name="id" value={id}/><button disabled={pending} className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">{pending?"Проверка тестов…":"Проверить и опубликовать"}</button>{state.message&&<p role="alert" className="text-destructive">{state.message}</p>}{state.success&&<p role="status">{state.success}</p>}</form>}
