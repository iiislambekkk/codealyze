"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CustomTests } from "@/components/custom-tests";

type Attempt = { aiStatus?: string; id: string; code: string; createdAt: string; status: string; score: number | null; results: unknown; feedback: string | null; teacherComment?: string | null };
type Message = { id?: string; role: string; content: string };

export function WorkspaceLeftTabs({ id, title, description, dueAt, tests, attachments, attempts, code, selectedAttemptId, onSelectAttempt, activeTab, onTabChange }: {
  id: string; title: string; description: string; dueAt: string | null;
  tests: { id: string; input: string; expected: string }[];
  attachments: { id: string; name: string }[]; attempts: Attempt[]; code: string; selectedAttemptId?: string; onSelectAttempt: (id: string) => void; activeTab: string; onTabChange: (tab: string) => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hints, setHints] = useState<{ level: number; content: string }[]>([]);
  const [hintBusy, setHintBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/assignments/${id}/chat`, { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(data => { if (active && data?.messages) setMessages(data.messages); });
    return () => { active = false; };
  }, [id]);
  useEffect(() => {
    let active = true;
    fetch(`/api/assignments/${id}/hints`, { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(data => { if (active && data?.hints) setHints(data.hints); });
    return () => { active = false; };
  }, [id]);

  async function revealHint() {
    setHintBusy(true); setError("");
    try {
      const response = await fetch(`/api/assignments/${id}/hints`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ level: hints.length + 1, code }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось получить подсказку");
      setHints(current => [...current, data.hint]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось получить подсказку"); }
    finally { setHintBusy(false); }
  }

  async function ask() {
    const message = question.trim();
    if (!message || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/assignments/${id}/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, code }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось получить ответ");
      setMessages(current => [...current, { role: "user", content: message }, { role: "assistant", content: data.answer }]);
      setQuestion("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось получить ответ"); }
    finally { setBusy(false); }
  }

  return <Tabs value={activeTab} onValueChange={onTabChange} className="h-full min-h-0 gap-0 bg-card">
    <TabsList variant="line" className="w-full justify-start overflow-x-auto rounded-none border-b px-2 py-1">
      <TabsTrigger value="description">Условие</TabsTrigger>
      <TabsTrigger value="hints">Подсказки</TabsTrigger>
      <TabsTrigger value="history">Попытки</TabsTrigger>
      <TabsTrigger value="custom">Свои тесты</TabsTrigger>
      <TabsTrigger value="chat">AI-чат</TabsTrigger>
    </TabsList>
    <TabsContent value="description" className="min-h-0 overflow-auto p-6">
      <h1 className="mb-5 text-2xl font-semibold">{title}</h1>
      <div className="prose max-w-none dark:prose-invert"><ReactMarkdown>{description}</ReactMarkdown></div>
      <p className="my-6 text-sm text-muted-foreground">{dueAt ? `Срок сдачи: ${new Date(dueAt).toLocaleString("ru-RU")}` : "Без срока сдачи"}</p>
      {tests.map((test, index) => <div key={test.id} className="mb-4 rounded-lg bg-muted/50 p-4 text-sm"><h2 className="mb-3 font-semibold">Пример {index + 1}</h2><p className="font-medium">Ввод</p><pre className="mb-3 overflow-auto whitespace-pre-wrap border-l-2 pl-3">{test.input}</pre><p className="font-medium">Ожидаемый вывод</p><pre className="overflow-auto whitespace-pre-wrap border-l-2 pl-3">{test.expected}</pre></div>)}
      {attachments.length > 0 && <h2 className="mb-2 font-semibold">Вложения</h2>}
      {attachments.map(a => <a key={a.id} className="block text-primary underline" href={`/api/assignments/${id}/attachments/${a.id}`}>{a.name}</a>)}
    </TabsContent>
    <TabsContent value="hints" className="min-h-0 overflow-auto p-6"><h2 className="mb-3 text-lg font-semibold">Подсказки</h2><p className="mb-4 text-sm text-muted-foreground">Открывайте подсказки по одной. Они учитывают задачу и ваш текущий код.</p><button className="rounded border px-3 py-2 text-sm disabled:opacity-50" disabled={hintBusy || hints.length >= 3} onClick={() => void revealHint()}>{hintBusy ? "Готовим…" : hints.length ? "Следующая подсказка" : "Показать подсказку"}</button>{error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}<ol className="mt-4 space-y-3">{hints.map(hint => <li key={hint.level} className="rounded bg-muted p-3">{hint.content}</li>)}</ol></TabsContent>
    <TabsContent value="history" className="min-h-0 overflow-auto p-4">
      <div className="mb-5 flex items-center justify-between"><div><h2 className="text-lg font-semibold">История попыток</h2><p className="text-xs text-muted-foreground">{attempts.length} запусков и отправок</p></div></div>
      {attempts.length ? <ol className="space-y-2">{attempts.map((a, index) => <li key={a.id}><button type="button" onClick={() => onSelectAttempt(a.id)} aria-current={selectedAttemptId === a.id ? "page" : undefined} className={`group w-full rounded-xl border p-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/50 ${selectedAttemptId === a.id ? "border-primary bg-primary/5" : "bg-card"}`}><div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold">Попытка #{attempts.length - index}</span><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${a.status === "ERROR" ? "bg-destructive/10 text-destructive" : a.score !== null ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}>{a.status === "ERROR" ? "Ошибка" : a.score === null ? "Пробный запуск" : `${a.score}/100`}</span></div><div className="mt-2 flex items-center justify-between text-xs text-muted-foreground"><time dateTime={a.createdAt}>{new Date(a.createdAt).toLocaleString("ru-RU", {dateStyle:"medium", timeStyle:"short"})}</time><span className="text-primary opacity-70 group-hover:opacity-100">Открыть →</span></div></button></li>)}</ol> : <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Попыток пока нет</p>}
    </TabsContent>
    <TabsContent value="custom" className="min-h-0 overflow-auto p-4"><CustomTests assignmentId={id} code={code} disabled={false} /></TabsContent>
    <TabsContent value="chat" className="flex min-h-0 flex-col p-4"><div className="min-h-0 flex-1 space-y-3 overflow-auto" aria-live="polite"><p className="text-sm text-muted-foreground">Я вижу условие задачи и текущий код. Подскажу следующий шаг, не раскрывая готовое решение.</p>{messages.map((m, i) => <div key={m.id ?? i} className={`rounded-lg p-3 text-sm ${m.role === "user" ? "ml-6 bg-primary/10" : "mr-6 bg-muted"}`}><ReactMarkdown>{m.content}</ReactMarkdown></div>)}</div><form className="mt-3 flex gap-2" onSubmit={event => { event.preventDefault(); void ask(); }}><input aria-label="Вопрос AI" className="min-w-0 flex-1 rounded border px-3 py-2 text-sm" maxLength={2000} value={question} onChange={event => setQuestion(event.target.value)} placeholder="Спросить о задаче или коде" /><button disabled={busy || !question.trim()} className="rounded bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50">{busy ? "Думаю…" : "Отправить"}</button></form>{error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}</TabsContent>
  </Tabs>;
}
