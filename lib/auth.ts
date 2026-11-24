import { betterAuth } from "better-auth";
import { createAuthMiddleware } from "@better-auth/core/api";
import type { HookEndpointContext } from "@better-auth/core";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";

export const auth = betterAuth({
    database: prismaAdapter(prisma, {
        provider: "postgresql",
        transaction: true,
    }),

    emailAndPassword: {
        enabled: true,
        requireEmailVerification: true,
        revokeSessionsOnPasswordReset: true,
        sendResetPassword: async ({ user, url }) => {
            await sendEmail(user.email, "Восстановление пароля Codalyze", `Чтобы восстановить пароль, откройте ссылку: ${url}`);
        },
    },
    emailVerification: {
        sendOnSignUp: true,
        sendOnSignIn: true,
        sendVerificationEmail: async ({ user, url }) => {
            await sendEmail(user.email, "Подтверждение почты Codalyze", `Подтвердите адрес электронной почты: ${url}`);
        },
    },
    user: {
        additionalFields: {
            role: {
                type: "string",
                required: false,
                defaultValue: "TEACHER",
                input: true,
            },
        },
    },
    plugins: [
        {
            id: "public-sign-up",
            hooks: {
                before: [
                    {
                        matcher: (context: HookEndpointContext) => context.path === "/sign-up/email",
                        handler: createAuthMiddleware(async (context) => {
                            const email = context.body.email;
                            const name = context.body.name;
                            const password = context.body.password;
                            if (typeof email !== "string" || typeof name !== "string" || typeof password !== "string") {
                                throw new Error("Имя, почта и пароль обязательны.");
                            }
                            context.body = { email, name, password, role: context.body.role === "STUDENT" ? "STUDENT" : "TEACHER" };
                        }),
                    },
                ],
            },
        },
    ],
});
