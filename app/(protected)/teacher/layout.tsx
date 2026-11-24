import type { ReactNode } from "react";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth-session";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function TeacherLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="p-8 text-muted-foreground">Загрузка кабинета…</div>}><AuthenticatedLayout>{children}</AuthenticatedLayout></Suspense>;
}

async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("TEACHER");
  return <DashboardShell role="TEACHER" name={session.user.name} email={session.user.email}>{children}</DashboardShell>;
}
