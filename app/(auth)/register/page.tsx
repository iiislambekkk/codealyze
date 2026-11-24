import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { AuthForm } from "@/components/auth/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "@/lib/auth";
import { getRoleHome } from "@/lib/auth-redirect";

export default async function RegisterPage() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (session) redirect(getRoleHome((session.user as { role?: string }).role));

    return (
        <main className="grid min-h-screen items-center bg-[radial-gradient(circle_at_top_left,theme(colors.primary/15),transparent_42%),linear-gradient(to_bottom,theme(colors.background),theme(colors.muted/40))] px-5 py-12 lg:grid-cols-2 lg:gap-16 lg:px-20">
            <div className="mx-auto w-full max-w-md lg:mx-0">
                <Link href="/" className="mb-10 inline-flex rounded-xl bg-primary px-4 py-2 text-xl font-bold tracking-tight text-primary-foreground">Codalyze</Link>
                <Card>
                    <CardHeader className="gap-2">
                        <CardTitle className="text-2xl">Регистрация</CardTitle>
                        <CardDescription>Создайте аккаунт ученика или преподавателя. Для входа подтвердите почту.</CardDescription>
                    </CardHeader>
                    <CardContent><AuthForm mode="register" /></CardContent>
                </Card>
            </div>
            <aside className="hidden max-w-xl lg:block"><p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-primary">Codalyze</p><h2 className="text-5xl font-semibold leading-tight">Код, обучение и прогресс в одном месте.</h2><p className="mt-6 text-lg text-muted-foreground">Практические задания и проверка решений помогают отслеживать результаты.</p><div className="mt-10 grid grid-cols-3 gap-3 text-sm"><span className="rounded-xl border bg-card p-4">Задания</span><span className="rounded-xl border bg-card p-4">Проверка</span><span className="rounded-xl border bg-card p-4">Результаты</span></div></aside>
        </main>
    );
}
