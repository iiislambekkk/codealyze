"use client";

import { AiFeedback } from "@/components/ai-feedback";

export type RunState = {
  id?: string;
  status: string;
  score: number | null;
  results: unknown;
  feedback: string | null;
  aiStatus?: string;
  completed?: number;
  total?: number;
  failureKind?: string;
  mode?: "run" | "submit";
  error?: string;
};

export function CurrentRun({ run }: { run: RunState | null }) {
  if (!run) return <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">Проверьте код на открытых тестах. Когда будете готовы, нажмите «Отправить решение» — эта попытка попадёт в журнал.</div>;

  const results = Array.isArray(run.results) ? run.results as { hidden?: boolean; passed?: boolean; input?: string; expected?: string; stdout?: string; stderr?: string; kind?: string }[] : [];
  const finished = ["PRACTICE", "GRADED", "ERROR"].includes(run.status);
  const title = run.mode === "submit" || run.score !== null ? "Отправка решения" : "Пробный запуск";
  const passed = results.filter(result => result.passed).length;
  const completed = run.completed ?? results.length;
  const total = run.total ?? Math.max(completed, results.length);

  return <section className="space-y-4 p-4" aria-live="polite">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="font-semibold">{title}</h2><p className="text-xs text-muted-foreground">{run.status === "QUEUED" ? "В очереди…" : run.status === "RUNNING" ? `Проверяем тесты: ${completed}${total ? ` из ${total}` : ""}` : run.status === "ERROR" ? "Проверка завершилась с ошибкой" : "Проверка завершена"}</p></div>
      {finished && run.status !== "ERROR" && <span className="rounded-md bg-muted px-3 py-1 text-sm font-medium">{run.score === null ? `${passed} из ${results.length} пройдено` : `${run.score}/100`}</span>}
    </div>
    {!finished && <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: total ? `${Math.max(5, completed / total * 100)}%` : "8%" }} /></div>}
    {run.error && <p role="alert" className="text-sm text-destructive">{run.error}</p>}
    {run.status === "ERROR" && !run.error && <p role="alert" className="text-sm text-destructive">Сервис проверки временно недоступен. Ваш код сохранён.</p>}
    {results.length > 0 && <div className="space-y-2">{results.map((result, index) => <details key={index} className="rounded-lg border" open={index === results.length - 1}>
      <summary className="cursor-pointer px-3 py-2 text-sm font-medium">{result.passed ? "✓" : "✕"} {result.hidden ? `Скрытая проверка ${index + 1}` : `Тест ${index + 1}`} · {result.passed ? "Пройден" : "Не пройден"}</summary>
      {!result.hidden && <div className="grid gap-2 border-t p-3 text-xs sm:grid-cols-3"><Log label="Ввод" value={result.input} /><Log label="Ожидалось" value={result.expected} /><Log label="Получено" value={result.stdout} />{result.stderr && <div className="sm:col-span-3"><Log label="Ошибка / stderr" value={result.stderr} error /></div>}{result.kind && result.kind !== "ok" && <p className="sm:col-span-3 text-muted-foreground">Причина: {result.kind}</p>}</div>}
    </details>)}</div>}
    {finished && run.status !== "ERROR" && run.id && <AiFeedback id={run.id} feedback={run.feedback} status={run.aiStatus} />}
  </section>;
}

function Log({ label, value, error = false }: { label: string; value?: string; error?: boolean }) {
  return <div><p className="mb-1 font-medium text-muted-foreground">{label}</p><pre className={`max-h-32 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 font-mono ${error ? "text-destructive" : ""}`}>{value || "—"}</pre></div>;
}
