import { betterAuth } from "better-auth";
import { createAuthMiddleware } from "@better-auth/core/api";
import type { HookEndpointContext } from "@better-auth/core";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma";

export const auth = betterAuth({
    database: prismaAdapter(prisma, {
        provider: "postgresql",
    }),

    emailAndPassword: {
        enabled: true,
    },
    user: {
        additionalFields: {
            role: {
                type: "string",
                required: false,
                defaultValue: "TEACHER",
                input: false,
            },
        },
    },
    plugins: [
        {
            id: "teacher-public-sign-up",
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
                            context.body = { email, name, password };
                        }),
                    },
                ],
            },
        },
    ],
});
