import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { auth } from "@/lib/auth";
import { getRoleHome, safeRedirectPath } from "@/lib/auth-redirect";
import { headers } from "next/headers";

export default function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
    return (
        <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-12">
            <div className="w-full max-w-md">
                <Link href="/" className="mb-8 block text-center text-xl font-semibold tracking-tight">Codalyze</Link>
                <Suspense fallback={<LoginCardFallback />}>
                    <LoginCard searchParams={searchParams} />
                </Suspense>
            </div>
        </main>
    );
}

async function LoginCard({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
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
                    <CardContent><AuthForm mode="login" callbackUrl={callbackUrl} /></CardContent>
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
