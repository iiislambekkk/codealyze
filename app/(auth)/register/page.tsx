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
        <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-12">
            <div className="w-full max-w-md">
                <Link href="/" className="mb-8 block text-center text-xl font-semibold tracking-tight">Codalyze</Link>
                <Card>
                    <CardHeader className="gap-2">
                        <CardTitle className="text-2xl">Регистрация преподавателя</CardTitle>
                        <CardDescription>Создайте аккаунт, чтобы начать работу с Codalyze. Регистрация учащихся доступна только через преподавателя.</CardDescription>
                    </CardHeader>
                    <CardContent><AuthForm mode="register" /></CardContent>
                </Card>
            </div>
        </main>
    );
}
