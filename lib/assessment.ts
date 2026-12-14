const issues = {
  wrong_answer: { label: "Неверный вывод", next: "Сравните ожидаемый и фактический вывод. Проверьте вычисления и формат ответа." },
  timeout: { label: "Превышено время", next: "Проверьте завершение циклов и число операций на больших входных данных." },
  runtime_error: { label: "Ошибка выполнения", next: "Посмотрите сообщение Python и проверьте, какие входные данные приводят к ошибке." },
  memory_limit: { label: "Превышена память", next: "Проверьте, какие списки и другие структуры растут вместе с объёмом входных данных." },
  output_limit: { label: "Слишком много вывода", next: "Проверьте, не печатает ли программа промежуточные значения или данные внутри цикла." },
  terminated: { label: "Выполнение прервано", next: "Проверьте ограничения задачи и повторите запуск после проверки кода." },
  unknown: { label: "Тест не пройден", next: "Разберите граничные случаи из условия и добавьте к ним собственные примеры." },
};

type Failure = keyof typeof issues;
export type AssessedTest = {
  number: number;
  passed: boolean;
  hidden: boolean;
  failure: Failure;
  input?: string;
  expected?: string;
  stdout?: string;
  stderr?: string;
};

export function assessedTests(results: unknown): AssessedTest[] {
  if (!Array.isArray(results)) return [];
  return results.flatMap((item: unknown, index) => {
    if (!item || typeof item !== "object" || !("passed" in item) || typeof item.passed !== "boolean") return [];
    const result = item as Record<string, unknown>;
    const hidden = result.hidden === true;
    const failure = !hidden && typeof result.kind === "string" && Object.hasOwn(issues, result.kind)
      ? result.kind as Failure
      : "unknown";
    const details = Object.fromEntries(["input", "expected", "stdout", "stderr"].flatMap(key =>
      typeof result[key] === "string" ? [[key, result[key]]] : []));
    return [{ number: index + 1, passed: item.passed, hidden, failure, ...details }];
  });
}

export function testIssue(test: AssessedTest) {
  return issues[test.failure];
}

export function compareTests(previous: AssessedTest[], current: AssessedTest[]) {
  const baseline = new Map(previous.map(test => [test.number, test.passed]));
  return {
    fixed: current.filter(test => baseline.get(test.number) === false && test.passed).map(test => test.number),
    regressed: current.filter(test => baseline.get(test.number) === true && !test.passed).map(test => test.number),
  };
}

export function difficultTests(attempts: AssessedTest[][]) {
  const counts = new Map<number, { number: number; hidden: boolean; failed: number; total: number }>();
  for (const tests of attempts) {
    for (const { number, hidden, passed } of tests) {
      const test = counts.get(number) ?? { number, hidden, failed: 0, total: 0 };
      test.total++;
      if (!passed) test.failed++;
      counts.set(number, test);
    }
  }
  return [...counts.values()].filter(test => test.failed > 0)
    .sort((a, b) => b.failed - a.failed || a.number - b.number);
}
