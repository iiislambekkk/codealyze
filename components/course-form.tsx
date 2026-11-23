"use client";
import { useState, useTransition } from "react";

export function CourseForm({ action, children, label }: { action: (data: FormData) => Promise<void>; children: React.ReactNode; label: string }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return <form className="grid gap-3 rounded-xl border bg-card p-5" action={data => start(async () => {
    setError("");
    try { await action(data); } catch (e) {
      if (e instanceof Error && e.message.includes("NEXT_REDIRECT")) throw e;
      setError("Не удалось сохранить. Проверьте поля, уникальность почты и повторите попытку.");
    }
  })}>{children}{error && <p role="alert" className="text-destructive">{error}</p>}<button disabled={pending} className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">{pending ? "Сохранение…" : label}</button></form>;
}
