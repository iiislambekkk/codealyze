"use client";
import { useEffect, useState } from "react";

type Test = { input: string; expected: string };
type Result = Test & { stdout: string; stderr: string; passed: boolean; kind: string };

export function CustomTests({ assignmentId, code, disabled }: { assignmentId: string; code: string; disabled: boolean }) {
  const [tests, setTests] = useState<Test[]>([]);
  const [saved, setSaved] = useState<Test[]>([]);
  const [results, setResults] = useState<Result[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const base = `/api/assignments/${assignmentId}/custom-tests`;
  useEffect(() => {
    let active = true;
    fetch(base, { cache: "no-store" }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Не удалось загрузить тесты");
      if (active) { setTests(data.tests); setSaved(data.tests); }
    }).catch(error => { if (active) setMessage(error.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [base]);
  const dirty = JSON.stringify(tests) !== JSON.stringify(saved);
  async function save() {
    setBusy(true); setMessage(""); setResults(null);
    try {
      const response = await fetch(base, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tests }) });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Не удалось сохранить тесты");
      setSaved(data.tests); setMessage("Тесты сохранены");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Ошибка сохранения"); }
    finally { setBusy(false); }
  }
  async function run() {
    setBusy(true); setMessage(""); setResults(null);
    try {
      const response = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Запуск недоступен");
      setResults(data.results);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Ошибка запуска"); }
    finally { setBusy(false); }
  }
  function change(index: number, field: keyof Test, value: string) {
    setTests(current => current.map((test, i) => i === index ? { ...test, [field]: value } : test));
    setResults(null); setMessage("");
  }
  return <section className="rounded border p-4" aria-labelledby="custom-tests-title">
    <h3 id="custom-tests-title" className="font-semibold">Мои тесты</h3>
    <p className="mb-3 text-sm text-muted-foreground">Добавьте до пяти примеров. Они видны только вам и не влияют на оценку. Запуск использует текущий код из редактора.</p>
    {loading ? <p>Загрузка тестов…</p> : <>
      <div className="grid gap-3">{tests.map((test, index) => <div key={index} className="rounded border p-3">
        <div className="mb-2 flex items-center justify-between"><strong>Тест {index + 1}</strong><button type="button" className="text-sm underline" disabled={busy} onClick={() => { setTests(current => current.filter((_, i) => i !== index)); setResults(null); }}>Удалить</button></div>
        <label className="block text-sm">Входные данные<textarea className="mt-1 min-h-16 w-full rounded border p-2 font-mono" maxLength={2000} value={test.input} onChange={event => change(index, "input", event.target.value)} /></label>
        <label className="mt-2 block text-sm">Ожидаемый вывод<textarea className="mt-1 min-h-16 w-full rounded border p-2 font-mono" maxLength={2000} value={test.expected} onChange={event => change(index, "expected", event.target.value)} /></label>
        {results?.[index] && <div className="mt-2 rounded bg-muted p-2 text-sm" role="status"><strong>{results[index].passed ? "Пройден" : "Не пройден"}</strong><p>Получено:</p><pre className="overflow-auto whitespace-pre-wrap">{results[index].stdout || "—"}</pre>{results[index].stderr && <pre className="overflow-auto whitespace-pre-wrap text-destructive">{results[index].stderr}</pre>}{results[index].kind !== "ok" && <p>Причина: {results[index].kind}</p>}</div>}
      </div>)}</div>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="rounded border px-3 py-2 disabled:opacity-50" disabled={busy || tests.length >= 5} onClick={() => setTests(current => [...current, { input: "", expected: "" }])}>Добавить тест</button><button type="button" className="rounded border px-3 py-2 disabled:opacity-50" disabled={busy || !dirty} onClick={save}>Сохранить</button><button type="button" className="rounded bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50" disabled={busy || disabled || dirty || !saved.length} onClick={run}>{busy ? "Подождите…" : "Запустить мои тесты"}</button></div>
      {dirty && <p className="mt-2 text-sm">Сохраните изменения перед запуском.</p>}
      {message && <p className="mt-2 text-sm" role="status">{message}</p>}
    </>}
  </section>;
}
