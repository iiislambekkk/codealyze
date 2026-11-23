import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getRoleHome } from "@/lib/auth-redirect";

export async function requireUser() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) redirect("/login");
    return session as NonNullable<typeof session> & { user: { role: string; name: string } };
}

export async function requireRole(role: "TEACHER" | "STUDENT") {
    const session = await requireUser();
    const user = session.user as { role: string; name: string };
    if (user.role !== role) redirect(getRoleHome(user.role));
    return session;
}
