"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { CurrentRun, type RunState } from "@/components/current-run";

const Editor = dynamic(() => import("@monaco-editor/react"), { ssr: false });
type Message = { id?: string; role: string; content: string };

export function AttemptWorkspace({ assignmentId, attempt, title }: { assignmentId: string; title: string; attempt: RunState & { id: string; code: string; createdAt: string } }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch(`/api/assignments/${assignmentId}/chat?attemptId=${encodeURIComponent(attempt.id)}`, { cache: "no-store" })
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (active && data?.messages) setMessages(data.messages); });
    return () => { active = false; };
  }, [assignmentId, attempt.id]);
  async function ask() {
    const message = question.trim();
    if (!message || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/assignments/${assignmentId}/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, code: attempt.code, attemptId: attempt.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось получить ответ");
      setMessages(current => [...current, { role: "user", content: message }, { role: "assistant", content: data.answer }]);
      setQuestion("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Ошибка соединения"); }
    finally { setBusy(false); }
  }
  return <main className="flex h-[calc(100dvh-7rem)] min-h-[520px] flex-col overflow-hidden">
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b py-3">
      <div><Link href={`/student/assignments/${assignmentId}`} className="text-sm text-primary hover:underline">← К заданию</Link><h1 className="text-lg font-semibold">{title} · Попытка от {new Date(attempt.createdAt).toLocaleString("ru-RU")}</h1></div>
      <span className="rounded-full border bg-muted px-3 py-1 text-xs font-medium">Только просмотр</span>
    </header>
    <div className="grid min-h-0 flex-1 gap-2 py-2 md:grid-cols-[minmax(260px,34%)_minmax(0,1fr)]">
      <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card" aria-label="AI чат попытки">
        <div className="shrink-0 border-b px-4 py-3"><h2 className="font-semibold">Обсудить попытку с AI</h2><p className="text-xs text-muted-foreground">Отдельный чат для этого кода</p></div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">{messages.length === 0 && <p className="text-sm text-muted-foreground">Спросите, почему тест не прошёл или как улучшить это решение.</p>}{messages.map((message, index) => <div key={message.id ?? index} className={`rounded-xl p-3 text-sm ${message.role === "user" ? "ml-5 bg-primary/10" : "mr-5 bg-muted"}`}><ReactMarkdown>{message.content}</ReactMarkdown></div>)}</div>
        <form onSubmit={event => { event.preventDefault(); void ask(); }} className="flex shrink-0 gap-2 border-t p-3"><input aria-label="Вопрос о попытке" value={question} onChange={event => setQuestion(event.target.value)} maxLength={2000} placeholder="Спросить об этом решении" className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm" /><button disabled={busy || !question.trim()} className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50">{busy ? "…" : "Отправить"}</button></form>
        {error && <p role="alert" className="px-3 pb-3 text-sm text-destructive">{error}</p>}
      </section>
      <div className="grid min-h-0 gap-2 md:grid-rows-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card"><h2 className="shrink-0 border-b px-4 py-3 font-semibold">Код попытки</h2><div className="min-h-0 flex-1"><Editor height="100%" language="python" value={attempt.code} options={{ readOnly: true, domReadOnly: true, minimap: { enabled: false }, automaticLayout: true }} /></div></section>
        <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card"><h2 className="shrink-0 border-b px-4 py-3 font-semibold">Результаты проверки</h2><div className="min-h-0 flex-1 overflow-y-auto"><CurrentRun run={attempt} /></div></section>
      </div>
    </div>
  </main>;
}
