"use client";

import { useEffect, useState } from "react";

type Feedback = { criteria?: {criterion:string;verdict:string;evidence:string;suggestion:string;lineNumbers?:number[]}[]; strengths: string[]; problems: string[]; explanation: string; nextStep: string };

type Props = { id?: string; feedback: string | null; status?: string; teacherView?: boolean; code?: string; onUpdate?: (feedback: string, status: string) => void };
export function AiFeedback(props: Props) {
  return <FeedbackContent key={`${props.id ?? ''}:${props.status ?? ''}:${props.feedback ?? ''}`} {...props}/>;
}
function FeedbackContent({ id, feedback, status, teacherView, code, onUpdate }: Props) {
  const [current, setCurrent] = useState(feedback);
  const [aiStatus, setAiStatus] = useState(status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id || aiStatus !== "PROCESSING") return;
    let active = true;
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/submissions/${id}/analysis`, { cache: "no-store" });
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
      if (!response.ok && response.status !== 202) throw new Error(data.error || "ИИ-разбор недоступен");
      setAiStatus(data.aiStatus);
      if (data.feedback) { setCurrent(data.feedback); onUpdate?.(data.feedback, data.aiStatus); }
    } catch (cause) { setAiStatus("UNAVAILABLE"); setError(cause instanceof Error ? cause.message : "ИИ-разбор недоступен"); }
    finally { setBusy(false); }
  }

  const lines = code?.split(/\r\n|\n|\r/);
  return <section className="mt-4 space-y-2 border-t pt-3 text-sm" aria-label="ИИ-разбор" aria-live="polite">
    <h3 className="font-semibold">Разбор решения с ИИ</h3><p className="text-xs leading-5 text-muted-foreground">{teacherView ? "Ученик увидит разбор в своей попытке. Балл по тестам сохраняется." : "Рекомендации помогают доработать решение. Балл выставляется по тестам."}</p>
    {parsed ? <div className="space-y-4">{parsed.criteria?.length ? <div className="grid gap-3">{parsed.criteria.map((c,i)=><div key={i} className="rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-2"><h4 className="font-medium">{c.criterion}</h4><span className="text-xs text-muted-foreground">{({met:"Выполнен",partial:"Частично",unmet:"Нужно доработать",unknown:"Недостаточно данных"} as Record<string,string>)[c.verdict]??c.verdict}</span></div><p className="mt-2 whitespace-pre-wrap leading-6">{c.evidence}</p>
    {Array.isArray(c.lineNumbers)&&c.lineNumbers.length>0&&<div className="mt-2 min-w-0">
      <p className="text-xs text-muted-foreground">Строки кода: {c.lineNumbers.join(", ")}</p>
      {lines&&<pre className="mt-2 max-h-52 overflow-auto rounded bg-muted p-3 text-xs leading-6" tabIndex={0}><code>{c.lineNumbers.map(number=>String(number).padStart(3)+"  "+(lines[number-1]??"")).join("\n")}</code></pre>}
    </div>}{c.suggestion&&<p className="mt-2 leading-6 text-muted-foreground">{c.suggestion}</p>}</div>)}</div>:null}<div><h4 className="font-medium">Что получилось</h4>{parsed.strengths.length ? <ul className="list-disc pl-5">{parsed.strengths.map((text, index) => <li key={index}>{text}</li>)}</ul> : <p>Сильные стороны пока не выделены.</p>}</div><div><h4 className="font-medium">Что улучшить</h4>{parsed.problems.length ? <ul className="list-disc pl-5">{parsed.problems.map((text, index) => <li key={index}>{text}</li>)}</ul> : <p>Замечаний пока нет.</p>}</div><div><h4 className="font-medium">Объяснение</h4><p>{parsed.explanation}</p></div><div><h4 className="font-medium">Следующий шаг</h4><p>{parsed.nextStep}</p></div></div> : <p className="text-muted-foreground">{aiStatus === "PROCESSING" ? "ИИ анализирует код и результаты тестов…" : aiStatus === "PENDING" ? "Запросите разбор, чтобы получить рекомендации по этому решению." : "ИИ-разбор временно недоступен."}</p>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {id && !parsed && aiStatus !== "PROCESSING" && <button type="button" disabled={busy} onClick={() => void retry()} className="rounded border px-3 py-2 disabled:opacity-50">{busy ? "Запускаем…" : teacherView || aiStatus === "PENDING" ? "Получить разбор" : "Повторить разбор"}</button>}
  </section>;
}
