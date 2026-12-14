"use client";

import { useActionState, useState } from "react";
import { savePublishedRubric } from "@/lib/rubric-actions";
import { rubricCriteria } from "@/lib/rubric";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function RubricField({ value, onChange, error }: { value: string; onChange: (value: string) => void; error?: string }) {
  return <label className="grid gap-2 text-sm">
    <span className="font-medium">Критерии ИИ-разбора</span>
    <span className="text-muted-foreground">Один критерий на строку. До шести критериев, по 300 символов. Пустая рубрика использует стандартные критерии.</span>
    <Textarea name="rubric" rows={6} maxLength={4000} value={value} onChange={event => onChange(event.target.value)} placeholder={"Считывает два целых числа из одной строки\nВычисляет сумму без подстановки готового ответа"} />
    <span className="text-xs text-muted-foreground">{rubricCriteria(value).length} / 6 критериев</span>
    {error && <span className="text-destructive" role="alert">{error}</span>}
  </label>;
}

export function PublishedRubricEditor({ id, versionId, revision, initialValue }: { id: string; versionId: string; revision: number; initialValue: string }) {
  const [value, setValue] = useState(initialValue);
  const [state, action, pending] = useActionState(savePublishedRubric, {});
  return <form action={action} className="grid gap-4 rounded-lg border bg-card p-5">
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="versionId" value={versionId} />
    <input type="hidden" name="expectedRevision" value={state.revision ?? revision} />
    <RubricField value={value} onChange={setValue} error={state.error} />
    <p className="text-sm text-muted-foreground">Критерии применяются к этой версии задания. После изменения рубрики её ИИ-разборы потребуется запросить заново. Баллы и результаты тестов сохранятся.</p>
    {state.success && <p role="status" className="text-sm text-primary">{state.success}</p>}
    <Button className="w-fit" disabled={pending}>{pending ? "Сохранение…" : "Сохранить рубрику"}</Button>
  </form>;
}
