import type { ReactNode } from "react";
import { requireRole } from "@/lib/auth-session";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default async function StudentLayout({ children }: { children: ReactNode }) {
    const session = await requireRole("STUDENT");
    return <DashboardShell role="STUDENT" name={session.user.name} email={session.user.email}>{children}</DashboardShell>;
}
