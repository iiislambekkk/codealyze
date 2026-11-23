export function Field({ label, name, type = "text", value, required = true }: { label: string; name: string; type?: string; value?: string; required?: boolean }) {
  return <label className="grid gap-1 text-sm">{label}<input className="rounded-md border bg-background px-3 py-2" name={name} type={type} defaultValue={value} required={required} maxLength={type === "password" ? 128 : 254} minLength={type === "password" ? 12 : undefined} /></label>;
}
export function Area({ label, name, value = "" }: { label: string; name: string; value?: string }) {
  return <label className="grid gap-1 text-sm">{label}<textarea name={name} defaultValue={value} rows={5} maxLength={100000} className="rounded-md border bg-background px-3 py-2 font-mono" /></label>;
}
