"use client";

import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Test = { input: string; expected: string };
type Result = Test & { stdout: string; stderr: string; passed: boolean; kind: string };

export function CustomTests({ assignmentId, code, disabled }: { assignmentId: string; code: string; disabled: boolean }) {
  const [tests, setTests] = useState<Test[]>([]);
  const [saved, setSaved] = useState<Test[]>([]);
  const [results, setResults] = useState<Result[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState("input");
  const base = `/api/assignments/${assignmentId}/custom-tests`;

  useEffect(() => {
    let active = true;
    fetch(base, { cache: "no-store" }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось загрузить тесты");
      if (active) { setTests(data.tests); setSaved(data.tests); }
    }).catch(cause => { if (active) setMessage(cause instanceof Error ? cause.message : "Не удалось загрузить тесты"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [base]);

  const dirty = JSON.stringify(tests) !== JSON.stringify(saved);
  function change(index: number, field: keyof Test, value: string) {
    setTests(current => current.map((test, i) => i === index ? { ...test, [field]: value } : test));
    setResults(null); setMessage("");
  }
  async function save() {
    setBusy(true); setMessage(""); setResults(null);
    try {
      const response = await fetch(base, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tests }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось сохранить тесты");
      setSaved(data.tests); setMessage("Тесты сохранены");
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Ошибка сохранения"); }
    finally { setBusy(false); }
  }
  async function run() {
    setBusy(true); setMessage(""); setResults(null);
    try {
      const response = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Запуск недоступен");
      setResults(data.results);
      setTab("output");
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Ошибка запуска"); }
    finally { setBusy(false); }
  }

  return <Tabs value={tab} onValueChange={setTab} className="rounded-lg border">
    <TabsList variant="line" className="w-full justify-start rounded-none border-b px-2"><TabsTrigger value="input">Свой ввод</TabsTrigger><TabsTrigger value="output">Результат sandbox</TabsTrigger></TabsList>
    <TabsContent value="input" className="space-y-3 p-4">
      <p className="text-sm text-muted-foreground">Добавьте до пяти собственных тестов. Они не влияют на оценку.</p>
      {loading ? <p className="text-sm">Загрузка тестов…</p> : tests.map((test, index) => <div key={index} className="rounded border p-3">
        <div className="mb-2 flex items-center justify-between"><strong className="text-sm">Тест {index + 1}</strong><button type="button" className="text-sm underline" disabled={busy} onClick={() => { setTests(current => current.filter((_, i) => i !== index)); setResults(null); }}>Удалить</button></div>
        <label className="block text-sm">Входные данные<textarea className="mt-1 min-h-16 w-full rounded border p-2 font-mono" maxLength={2000} value={test.input} onChange={event => change(index, "input", event.target.value)} /></label>
        <label className="mt-2 block text-sm">Ожидаемый вывод<textarea className="mt-1 min-h-16 w-full rounded border p-2 font-mono" maxLength={2000} value={test.expected} onChange={event => change(index, "expected", event.target.value)} /></label>
      </div>)}
      <div className="flex flex-wrap gap-2"><button type="button" className="rounded border px-3 py-2 text-sm disabled:opacity-50" disabled={busy || tests.length >= 5} onClick={() => setTests(current => [...current, { input: "", expected: "" }])}>Добавить тест</button><button type="button" className="rounded border px-3 py-2 text-sm disabled:opacity-50" disabled={busy || !dirty} onClick={() => void save()}>Сохранить</button><button type="button" className="rounded bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50" disabled={busy || disabled || dirty || !saved.length} onClick={() => void run()}>{busy ? "Выполняется…" : "Запустить мои тесты"}</button></div>
      {dirty && <p className="text-sm text-muted-foreground">Сохраните изменения перед запуском.</p>}
      {message && <p role="status" className="text-sm">{message}</p>}
    </TabsContent>
    <TabsContent value="output" className="space-y-3 p-4">{results ? results.map((result, index) => <div key={index} className="rounded border p-3 text-sm"><strong>{result.passed ? "Пройден" : "Не пройден"} · Тест {index + 1}</strong><p className="mt-2">Получено:</p><pre className="overflow-auto whitespace-pre-wrap rounded bg-muted p-2">{result.stdout || "—"}</pre>{result.stderr && <pre className="overflow-auto whitespace-pre-wrap text-destructive">{result.stderr}</pre>}{result.kind !== "ok" && <p>Причина: {result.kind}</p>}</div>) : <p className="text-sm text-muted-foreground">Запустите свои тесты, чтобы увидеть вывод.</p>}</TabsContent>
  </Tabs>;
}
