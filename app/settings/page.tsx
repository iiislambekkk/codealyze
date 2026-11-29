import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AccountSettings } from "@/components/auth/account-settings";

export default function Page() {
  return <Suspense fallback={<main className="p-8 text-muted-foreground" role="status">Загрузка настроек…</main>}><Content /></Suspense>;
}

async function Content() {
  const session = await requireUser();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.user.id } });
  const home = user.role === "TEACHER" ? "/teacher" : "/student";
  return <DashboardShell role={user.role} name={user.name} email={user.email} image={user.image ? `${user.image}?v=${user.updatedAt.getTime()}` : null}>
    <main className="grid gap-8">
      <header>
        <nav className="text-sm text-muted-foreground" aria-label="Навигация"><Link href={home} className="hover:text-foreground hover:underline">Кабинет</Link><span className="mx-2">/</span>Настройки</nav>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Настройки аккаунта</h1>
        <p className="mt-2 text-muted-foreground">Управляйте профилем, паролем и активными сеансами.</p>
      </header>
      <AccountSettings name={user.name} image={user.image ? `${user.image}?v=${user.updatedAt.getTime()}` : null} mustChange={user.mustChangePassword} />
    </main>
  </DashboardShell>;
}
