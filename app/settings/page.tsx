import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";
import { AccountSettings } from "@/components/auth/account-settings";
export default function Page(){return <Suspense fallback={<main className="mx-auto max-w-3xl p-8">Загрузка настроек…</main>}><Content/></Suspense>}
async function Content(){const session=await requireUser();const user=await prisma.user.findUniqueOrThrow({where:{id:session.user.id}});return <main className="mx-auto max-w-3xl p-8"><Link className="text-sm underline" href={user.role==="TEACHER"?"/teacher":"/student"}>← Вернуться в кабинет</Link><h1 className="my-8 text-3xl font-semibold">Настройки аккаунта</h1><AccountSettings name={user.name} image={user.image} mustChange={user.mustChangePassword}/></main>}
