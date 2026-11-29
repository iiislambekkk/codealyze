import type { ReactNode } from "react";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function StudentLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="p-8 text-muted-foreground">Загрузка кабинета…</div>}><AuthenticatedLayout>{children}</AuthenticatedLayout></Suspense>;
}

async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("STUDENT");
  const profile = await prisma.user.findUnique({ where: { id: session.user.id }, select: { image: true, updatedAt: true } });
  const image = profile?.image ? `${profile.image}?v=${profile.updatedAt.getTime()}` : null;
  return <DashboardShell image={image} role="STUDENT" name={session.user.name} email={session.user.email}>{children}</DashboardShell>;
}
