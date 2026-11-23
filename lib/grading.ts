export function normalizeOutput(value: string) {
  return value.replace(/\r\n/g, "\n").trimEnd();
}
export function grade(results: { passed: boolean }[]) {
  if (!results.length) throw new Error("No tests");
  return Math.round(100 * results.filter(r => r.passed).length / results.length);
}
