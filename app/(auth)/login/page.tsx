import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { auth } from "@/lib/auth";
import { getRoleHome, safeRedirectPath } from "@/lib/auth-redirect";
import { headers } from "next/headers";

export default function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[]; verify?: string }> }) {
    return (
        <main className="grid min-h-screen items-center bg-[radial-gradient(circle_at_top_left,theme(colors.primary/15),transparent_42%),linear-gradient(to_bottom,theme(colors.background),theme(colors.muted/40))] px-5 py-12 lg:grid-cols-2 lg:gap-16 lg:px-20">
            <div className="mx-auto w-full max-w-md lg:mx-0">
                <Link href="/" className="mb-10 inline-flex rounded-xl bg-primary px-4 py-2 text-xl font-bold tracking-tight text-primary-foreground">Codalyze</Link>
                <Suspense fallback={<LoginCardFallback />}>
                    <LoginCard searchParams={searchParams} />
                </Suspense>
            </div>
            <aside className="hidden max-w-xl lg:block"><p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-primary">Codalyze</p><h2 className="text-5xl font-semibold leading-tight">Код, обучение и прогресс в одном месте.</h2><p className="mt-6 text-lg text-muted-foreground">Практические задания и проверка решений помогают отслеживать результаты.</p><div className="mt-10 grid grid-cols-3 gap-3 text-sm"><span className="rounded-xl border bg-card p-4">Задания</span><span className="rounded-xl border bg-card p-4">Проверка</span><span className="rounded-xl border bg-card p-4">Результаты</span></div></aside>
        </main>
    );
}

async function LoginCard({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[]; verify?: string }> }) {
    const params = await searchParams;
    const callbackUrl = safeRedirectPath(params.callbackUrl) ?? "/teacher";
    const session = await auth.api.getSession({ headers: await headers() });
    if (session) redirect(safeRedirectPath(params.callbackUrl) ?? getRoleHome((session.user as { role?: string }).role));

    return (
        <Card>
            <CardHeader className="gap-2">
                <CardTitle className="text-2xl">С возвращением</CardTitle>
                        <CardDescription>Войдите в аккаунт преподавателя или учащегося.</CardDescription>
                    </CardHeader>
                    <CardContent>{params.verify === "1" && <p role="status" className="mb-4 text-sm">Проверьте почту и подтвердите адрес по ссылке, затем войдите.</p>}<AuthForm mode="login" callbackUrl={callbackUrl} /></CardContent>
        </Card>
    );
}

function LoginCardFallback() {
    return (
        <Card>
            <CardHeader className="gap-2">
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="h-4 w-full" />
            </CardHeader>
            <CardContent className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
            </CardContent>
        </Card>
    );
}
