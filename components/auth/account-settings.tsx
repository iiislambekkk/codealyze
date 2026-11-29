"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AvatarCrop } from "@/components/auth/avatar-crop";

type Session = { token: string; userAgent?: string | null; createdAt: Date };

export function AccountSettings({ name, image, mustChange }: { name: string; image: string | null; mustChange: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [sessions, setSessions] = useState<Session[]>([]);
  useEffect(() => { void authClient.listSessions().then(result => setSessions(result.data ?? [])); }, []);

  return <div className="mx-auto w-full max-w-3xl divide-y">
      {mustChange && <p className="mb-6 rounded-md border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm">Смените пароль для продолжения работы.</p>}
      <section id="profile" className="scroll-mt-24 py-8 first:pt-0">
        <div className="mb-8"><h2 className="text-xl font-semibold tracking-tight">Профиль</h2><p className="mt-1 text-sm text-muted-foreground">Ваше имя и фотография в приложении.</p></div>
        <div className="grid gap-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-8">
          <div><h3 className="text-sm font-medium">Фотография</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">PNG, JPEG или WebP, до 2 МБ</p></div>
          <AvatarCrop name={name} image={image} onMessage={setMessage} />
          <div className="hidden border-t sm:block" /><div className="border-t" />
          <div><h3 className="text-sm font-medium">Отображаемое имя</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Видно преподавателям и ученикам</p></div>
          <form className="grid max-w-md gap-3" onSubmit={async event => { event.preventDefault(); const data = new FormData(event.currentTarget); const result = await authClient.updateUser({ name: String(data.get("name")) }); setMessage(result.error?.message ?? "Имя обновлено"); router.refresh(); }}><Label htmlFor="profile-name">Имя</Label><Input id="profile-name" name="name" defaultValue={name} required minLength={2} maxLength={100} /><Button className="mt-1 justify-self-start">Сохранить</Button></form>
        </div>
      </section>
      <section id="security" className="scroll-mt-24 py-8">
        <div className="mb-8"><h2 className="text-xl font-semibold tracking-tight">Безопасность</h2><p className="mt-1 text-sm text-muted-foreground">Обновите пароль для защиты аккаунта.</p></div>
        <div className="grid gap-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-8"><div><h3 className="text-sm font-medium">Смена пароля</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">Не менее 12 символов</p></div><form className="grid max-w-md gap-4" onSubmit={async event => { event.preventDefault(); const data = new FormData(event.currentTarget); const result = await fetch("/api/profile/password-changed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: String(data.get("current")), newPassword: String(data.get("next")) }) }); setMessage(result.ok ? "Пароль изменён" : ((await result.json()).error ?? "Ошибка смены пароля")); router.refresh(); }}><div className="grid gap-2"><Label htmlFor="current-password">Текущий пароль</Label><Input id="current-password" name="current" type="password" autoComplete="current-password" required /></div><div className="grid gap-2"><Label htmlFor="new-password">Новый пароль</Label><Input id="new-password" name="next" type="password" autoComplete="new-password" minLength={12} required /></div><Button className="justify-self-start">Обновить пароль</Button></form></div>
      </section>
      <section id="sessions" className="scroll-mt-24 py-8">
        <div className="mb-8"><h2 className="text-xl font-semibold tracking-tight">Активные сеансы</h2><p className="mt-1 text-sm text-muted-foreground">Устройства, с которых выполнен вход.</p></div>
        <div className="divide-y rounded-lg border bg-card px-4 sm:px-5">{sessions.length ? sessions.map(session => <div className="flex items-center justify-between gap-4 py-4" key={session.token}><div className="min-w-0"><p className="break-words text-sm font-medium">{session.userAgent ?? "Неизвестное устройство"}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(session.createdAt).toLocaleDateString("ru-RU")}</p></div><Button variant="ghost" size="sm" onClick={async () => { await authClient.revokeSession({ token: session.token }); setSessions(value => value.filter(item => item.token !== session.token)); }}>Завершить</Button></div>) : <p className="py-5 text-sm text-muted-foreground">Список сеансов пуст.</p>}</div><Button variant="outline" className="mt-4" onClick={async () => { await authClient.revokeOtherSessions(); const result = await authClient.listSessions(); setSessions(result.data ?? []); }}>Завершить другие сеансы</Button>
      </section>
      {message && <p role="status" className="py-4 text-sm text-primary">{message}</p>}
  </div>;
}
