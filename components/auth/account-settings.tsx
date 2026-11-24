"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function AccountSettings({ name, image, mustChange }: { name: string; image: string | null; mustChange: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [sessions, setSessions] = useState<Array<{ token: string; userAgent?: string | null; createdAt: Date }>>([]);
  useEffect(() => { void authClient.listSessions().then(result => setSessions(result.data ?? [])); }, []);
  return <div className="grid gap-6">
    {mustChange && <p className="rounded-xl border border-amber-500 p-4">Смените пароль для продолжения работы.</p>}
    <form className="grid gap-3 rounded-xl border p-5" onSubmit={async event => {
      event.preventDefault(); const data = new FormData(event.currentTarget);
      const result = await authClient.updateUser({ name: String(data.get("name")) });
      setMessage(result.error?.message ?? "Имя обновлено"); router.refresh();
    }}><h2 className="text-xl font-semibold">Профиль</h2><label>Имя<input className="block w-full rounded border p-2" name="name" defaultValue={name} required minLength={2} maxLength={100} /></label><button className="rounded bg-primary p-2 text-primary-foreground">Сохранить имя</button></form>
    <div className="grid gap-3 rounded-xl border p-5"><h2 className="text-xl font-semibold">Аватар</h2>{image && <img src={image} alt="Ваш аватар" className="size-20 rounded-full object-cover" />}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async event => { const file = event.target.files?.[0]; if (!file) return; const result = await fetch("/api/profile/avatar", { method: "POST", headers: { "Content-Type": file.type }, body: file }); setMessage(result.ok ? "Аватар обновлён" : "Не удалось загрузить аватар"); router.refresh(); }} /><p className="text-sm text-muted-foreground">PNG, JPEG или WebP до 2 МБ.</p></div>
    <form className="grid gap-3 rounded-xl border p-5" onSubmit={async event => { event.preventDefault(); const data = new FormData(event.currentTarget); const result = await fetch("/api/profile/password-changed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: String(data.get("current")), newPassword: String(data.get("next")) }) }); setMessage(result.ok ? "Пароль изменён" : ((await result.json()).error ?? "Ошибка смены пароля")); router.refresh(); }}><h2 className="text-xl font-semibold">Смена пароля</h2><input className="rounded border p-2" name="current" type="password" placeholder="Текущий пароль" required /><input className="rounded border p-2" name="next" type="password" placeholder="Новый пароль (от 12 символов)" minLength={12} required /><button className="rounded bg-primary p-2 text-primary-foreground">Сохранить пароль</button></form>
    <section className="grid gap-3 rounded-xl border p-5"><h2 className="text-xl font-semibold">Активные сеансы</h2>{sessions?.map(session => <div className="flex justify-between gap-3 border-t py-2" key={session.token}><span className="text-sm">{session.userAgent ?? "Неизвестное устройство"} · {new Date(session.createdAt).toLocaleDateString()}</span><button className="text-sm underline" onClick={async () => { await authClient.revokeSession({ token: session.token }); setSessions(value => value?.filter(item => item.token !== session.token) ?? []); }}>Завершить</button></div>)}<button className="text-left text-sm underline" onClick={async () => { await authClient.revokeOtherSessions(); const result = await authClient.listSessions(); setSessions(result.data ?? []); }}>Завершить другие сеансы</button></section>
    {message && <p role="status">{message}</p>}
  </div>;
}
