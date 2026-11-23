import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";
import { getRoleHome } from "@/lib/auth-redirect";
import { headers } from "next/headers";

export default async function HomePage() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (session) redirect(getRoleHome((session.user as { role?: string }).role));

    return (
        <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-12">
            <section className="flex w-full max-w-xl flex-col items-start gap-6 rounded-2xl border bg-card p-8 shadow-sm sm:p-10">
                <p className="text-sm font-semibold tracking-wide text-muted-foreground">CODELAZE</p>
                <h1 className="text-3xl font-semibold tracking-tight">Среда для обучения программированию</h1>
                <p className="text-muted-foreground">Войдите в аккаунт или зарегистрируйтесь как преподаватель.</p>
                <div className="flex gap-3"><Button render={<Link href="/login" />}>Войти</Button><Button variant="outline" render={<Link href="/register" />}>Регистрация преподавателя</Button></div>
            </section>
        </main>
    );
}
