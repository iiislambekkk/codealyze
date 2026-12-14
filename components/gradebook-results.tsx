import { CheckCircle2, CircleAlert } from "lucide-react";
import { testIssue, type AssessedTest } from "@/lib/assessment";

export function TestResults({ tests }: { tests: AssessedTest[] }) {
  if (!tests.length) {
    return <section><h3 className="text-sm font-semibold">Результаты тестов</h3><p className="mt-2 text-sm text-muted-foreground">Для этой попытки результаты тестов отсутствуют.</p></section>;
  }
  const open = tests.filter(test => !test.hidden);
  const hidden = tests.filter(test => test.hidden);
  const firstFailure = tests.find(test => !test.passed && !test.hidden) ?? tests.find(test => !test.passed);

  return <section className="grid min-w-0 gap-3">
    <h3 className="text-sm font-semibold">Результаты тестов</h3>
    <div className="grid gap-3 sm:grid-cols-2">
      {[{ label: "Открытые", group: open }, { label: "Скрытые", group: hidden }].filter(({group}) => group.length).map(({label, group}) => {
        const passed = group.filter(test => test.passed).length;
        return <div key={label} className="rounded-lg border p-3">
          <div className="flex justify-between gap-2 text-sm"><span>{label}</span><span className="font-medium tabular-nums">{passed}/{group.length}</span></div>
          <progress className="mt-2 block h-2 w-full accent-primary" value={passed} max={group.length} aria-label={`Пройдено тестов · ${label}`} />
        </div>;
      })}
    </div>
    {firstFailure && <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
      <p className="font-medium">Что проверить с учеником</p>
      <p className="mt-1 leading-6 text-muted-foreground">{testIssue(firstFailure).next}</p>
    </div>}
    <div className="divide-y rounded-lg border">
      {tests.map(test => {
        const Icon = test.passed ? CheckCircle2 : CircleAlert;
        const details = ([["Входные данные", test.input], ["Ожидаемый вывод", test.expected], ["Вывод программы", test.stdout], ["Сообщение Python", test.stderr]] as const)
          .filter(([, value]) => value !== undefined);
        const label = <span className="inline-flex max-w-full flex-wrap items-center gap-x-3 gap-y-1 align-middle">
          <span className="font-medium">Тест {test.number}{test.hidden ? " · скрытый" : ""}</span>
          <span className={`inline-flex items-center gap-1.5 ${test.passed ? "text-primary" : "text-destructive"}`}><Icon className="size-4" aria-hidden />{test.passed ? "Пройден" : testIssue(test).label}</span>
        </span>;
        if (!details.length || test.hidden) return <div key={test.number} className="p-3 text-sm">{label}</div>;
        return <details key={test.number} open={firstFailure?.number === test.number} className="min-w-0 p-3 text-sm">
          <summary className="cursor-pointer">{label}</summary>
          <div className="mt-3 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            {details.map(([name, value]) => <div key={name} className="min-w-0">
              <p className="mb-1 text-xs text-muted-foreground">{name}</p>
              <pre tabIndex={0} className="max-h-64 overflow-auto rounded bg-muted p-3 text-xs">{value || "(пусто)"}</pre>
            </div>)}
          </div>
        </details>;
      })}
    </div>
  </section>;
}
