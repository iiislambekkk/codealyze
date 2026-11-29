"use client";

import { useEffect, useState } from "react";

type Feedback = { strengths: string[]; problems: string[]; explanation: string; nextStep: string };

export function AiFeedback({ id, feedback, status, onUpdate }: { id?: string; feedback: string | null; status?: string; onUpdate?: (feedback: string, status: string) => void }) {
  const [current, setCurrent] = useState(feedback);
  const [aiStatus, setAiStatus] = useState(status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { setCurrent(feedback); setAiStatus(status); }, [feedback, status]);
  useEffect(() => {
    if (!id || aiStatus !== "PROCESSING") return;
    let active = true;
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/submissions/${id}`, { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (active && (data.aiStatus === "READY" || data.aiStatus === "UNAVAILABLE")) {
          setAiStatus(data.aiStatus); setCurrent(data.feedback ?? null);
          if (data.feedback) onUpdate?.(data.feedback, data.aiStatus);
        }
      } catch {}
    }, 1200);
    return () => { active = false; window.clearInterval(timer); };
  }, [id, aiStatus, onUpdate]);

  let parsed: Feedback | null = null;
  try {
    const value = JSON.parse(current ?? "null");
    if (value && Array.isArray(value.strengths) && Array.isArray(value.problems) && typeof value.explanation === "string" && typeof value.nextStep === "string") parsed = value;
  } catch {}

  async function retry() {
    if (!id) return;
    setBusy(true); setError(""); setAiStatus("PROCESSING");
    try {
      const response = await fetch(`/api/submissions/${id}/analysis`, { method: "POST" });
      const data = await response.json();
      if (!response.ok && response.status !== 202) throw new Error(data.error || "AI-анализ недоступен");
      setAiStatus(data.aiStatus);
      if (data.feedback) { setCurrent(data.feedback); onUpdate?.(data.feedback, data.aiStatus); }
    } catch (cause) { setAiStatus("UNAVAILABLE"); setError(cause instanceof Error ? cause.message : "AI-анализ недоступен"); }
    finally { setBusy(false); }
  }

  return <section className="mt-4 space-y-2 border-t pt-3 text-sm" aria-label="AI-анализ" aria-live="polite">
    <h3 className="font-semibold">AI-оценка запуска</h3>
    {parsed ? <div className="space-y-2"><div><h4 className="font-medium">Что получилось</h4>{parsed.strengths.length ? <ul className="list-disc pl-5">{parsed.strengths.map((text, index) => <li key={index}>{text}</li>)}</ul> : <p>Сильные стороны пока не выделены.</p>}</div><div><h4 className="font-medium">Что улучшить</h4>{parsed.problems.length ? <ul className="list-disc pl-5">{parsed.problems.map((text, index) => <li key={index}>{text}</li>)}</ul> : <p>Замечаний пока нет.</p>}</div><div><h4 className="font-medium">Объяснение</h4><p>{parsed.explanation}</p></div><div><h4 className="font-medium">Следующий шаг</h4><p>{parsed.nextStep}</p></div></div> : <p className="text-muted-foreground">{aiStatus === "PROCESSING" ? "AI анализирует код и результаты тестов…" : aiStatus === "PENDING" ? "AI-оценка ещё не запущена." : "AI-оценка временно недоступна."}</p>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {id && !parsed && aiStatus !== "PROCESSING" && <button type="button" disabled={busy} onClick={() => void retry()} className="rounded border px-3 py-2 disabled:opacity-50">{busy ? "Запускаем…" : aiStatus === "PENDING" ? "Получить AI-оценку" : "Повторить AI-оценку"}</button>}
  </section>;
}
