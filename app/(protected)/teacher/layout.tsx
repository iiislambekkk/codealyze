import type { ReactNode } from "react";
import { requireRole } from "@/lib/auth-session";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default async function TeacherLayout({ children }: { children: ReactNode }) {
    const session = await requireRole("TEACHER");
    return <DashboardShell role="TEACHER" name={session.user.name} email={session.user.email}>{children}</DashboardShell>;
}
