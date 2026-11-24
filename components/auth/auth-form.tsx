"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { safeRedirectPath } from "@/lib/auth-redirect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const credentialsSchema = z.object({
    name: z.string().trim().min(2, "Укажите имя (минимум 2 символа)."),
    email: z.email("Введите корректный адрес электронной почты."),
    password: z.string().min(8, "Пароль должен содержать не менее 8 символов."),
});

type AuthFormProps = {
    mode: "login" | "register";
    callbackUrl?: string;
};

export function AuthForm({ mode, callbackUrl }: AuthFormProps) {
    const router = useRouter();
    const [name, setName] = useState("");
    const [role, setRole] = useState<"STUDENT" | "TEACHER">("STUDENT");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [pending, setPending] = useState(false);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");

        const parsed = mode === "register"
            ? credentialsSchema.safeParse({ name, email, password })
            : credentialsSchema.omit({ name: true }).safeParse({ email, password });

        if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? "Проверьте введённые данные.");
            return;
        }

        setPending(true);
        try {
            const result = mode === "register"
                ? await authClient.signUp.email({ name, email, password, role, callbackURL: "/login" })
                : await authClient.signIn.email({ email, password });

            if (result.error) {
                setError(result.error.message || "Не удалось выполнить запрос. Проверьте данные и попробуйте ещё раз.");
                return;
            }

            router.replace(mode === "register" ? "/login?verify=1" : (callbackUrl === "/teacher" ? ((result.data as { user?: { role?: string } } | null)?.user?.role === "STUDENT" ? "/student" : "/teacher") : callbackUrl ?? "/teacher"));
            router.refresh();
        } catch {
            setError("Не удалось связаться с сервером. Попробуйте ещё раз.");
        } finally {
            setPending(false);
        }
    }

    const isRegister = mode === "register";

    return (
        <form className="flex flex-col gap-5" onSubmit={submit}>
            {isRegister && <label className="flex flex-col gap-2 text-sm font-medium">Я регистрируюсь как<select className="rounded-md border bg-background px-3 py-2" value={role} onChange={event => setRole(event.target.value as "STUDENT" | "TEACHER")}><option value="STUDENT">Ученик</option><option value="TEACHER">Преподаватель</option></select></label>}
            {isRegister && (
                <label className="flex flex-col gap-2 text-sm font-medium">
                    Имя и фамилия
                    <Input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Александр Иванов" required minLength={2} maxLength={100} />
                </label>
            )}
            <label className="flex flex-col gap-2 text-sm font-medium">
                Электронная почта
                <Input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required maxLength={254} />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
                Пароль
                <Input type="password" autoComplete={isRegister ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Не менее 8 символов" required minLength={8} maxLength={128} />
            </label>
            {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            <Button className="h-11 w-full" type="submit" disabled={pending}>
                {pending ? "Подождите…" : isRegister ? "Зарегистрироваться" : "Войти"}
            </Button>
            {!isRegister && <Link className="text-right text-sm underline" href="/forgot-password">Забыли пароль?</Link>}
            <p className="text-center text-sm text-muted-foreground">
                {isRegister ? "Уже есть аккаунт? " : "Преподаёте и ещё не зарегистрированы? "}
                <Link className="font-medium text-foreground underline-offset-4 hover:underline" href={isRegister ? "/login" : "/register"}>
                    {isRegister ? "Войти" : "Создать аккаунт"}
                </Link>
            </p>
        </form>
    );
}

export function resolvedCallbackUrl(value: string | string[] | undefined) {
    return safeRedirectPath(value) ?? "/teacher";
}
