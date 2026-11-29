const fs = require('node:fs');
const path = require('node:path');

const file = path.join(process.cwd(), 'logs', 'sandbox.jsonl');
if (!fs.existsSync(file)) {
  console.log('Нет локальных запусков: logs/sandbox.jsonl ещё не создан.');
  process.exit(0);
}

const groups = new Map();
let failures = 0;
for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
  if (!line) continue;
  let event;
  try { event = JSON.parse(line); } catch { continue; }
  if (event.name !== 'python-runner') continue;
  if (event.step === 'failed') failures++;
  if (!Number.isFinite(event.durationMs) || event.step === 'failed') continue;
  const values = groups.get(event.step) || [];
  values.push(event.durationMs);
  groups.set(event.step, values);
}
const percentile = (values, p) => values[Math.ceil(values.length * p) - 1];
console.log(`Запусков: ${groups.get('total')?.length || 0}; ошибок: ${failures}`);
console.log('Этап\tКоличество\tМедиана, мс\tP95, мс');
for (const [step, values] of groups) {
  values.sort((a, b) => a - b);
  console.log(`${step}\t${values.length}\t${percentile(values, 0.5)}\t${percentile(values, 0.95)}`);
}
