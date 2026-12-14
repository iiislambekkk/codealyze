export function rubricCriteria(value: string | null | undefined) {
  return (value ?? "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

export function validRubric(lines: string[]) {
  return lines.length <= 6 && lines.every(line => line.length <= 300) && new Set(lines).size === lines.length;
}
