import { type AssessedTest, difficultTests } from "@/lib/assessment";

type Props = {
  scores: number[];
  total: number;
  passingScore?: number;
  attempts: AssessedTest[][];
};

export function ClassAssessment({ scores, total, passingScore, attempts }: Props) {
  if (!total) return null;
  const average = scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null;
  const tests = difficultTests(attempts);
  return <section className="grid min-w-0 gap-4 rounded-xl border bg-card p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <div>
      <h3 className="font-semibold">Итоги по заданию</h3>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-muted/45 p-3"><dt className="text-xs text-muted-foreground">С оценкой</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{scores.length}/{total}</dd></div>
        <div className="rounded-lg bg-muted/45 p-3"><dt className="text-xs text-muted-foreground">Средний балл</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{average??"—"}</dd></div>
      </dl>
      {passingScore!==undefined&&scores.length>0&&<p className="mt-3 text-sm text-muted-foreground">Проходной балл {passingScore} набрали {scores.filter(score=>score>=passingScore).length} из {scores.length} учеников с оценкой.</p>}
    </div>
    <div className="min-w-0 border-t pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
      <h3 className="font-semibold">Какие тесты вызывают трудности</h3>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">Последняя проверенная отправка каждого ученика на текущей версии тестов.</p>
      {tests.length ? <ul className="mt-3 grid gap-3">
        {tests.slice(0,3).map(test=><li key={test.number}>
          <div className="flex justify-between gap-2 text-sm"><span>Тест {test.number}{test.hidden?" · скрытый":""}</span><span className="text-xs tabular-nums text-muted-foreground">Не прошли {test.failed} из {test.total}</span></div>
          <progress className="mt-1 block h-1.5 w-full accent-destructive" value={test.failed} max={test.total} aria-label={`Не прошли тест ${test.number}`}/>
        </li>)}
      </ul> : <p className="mt-3 text-sm text-muted-foreground">{attempts.some(tests=>tests.length) ? "Все сохранённые результаты на текущей версии успешны." : "Пока нет сохранённых результатов на текущей версии."}</p>}
    </div>
  </section>;
}
