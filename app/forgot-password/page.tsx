"use client";
import {useState,type FormEvent} from "react";
import Link from "next/link";
import {authClient} from "@/lib/auth-client";
export default function Page(){
 const [message,setMessage]=useState(""),[error,setError]=useState(""),[pending,setPending]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();if(pending)return;setMessage("");setError("");setPending(true);try{const email=String(new FormData(event.currentTarget).get("email")??"").trim();const result=await authClient.requestPasswordReset({email,redirectTo:`${location.origin}/reset-password`});if(result.error)setError("Не удалось отправить письмо. Попробуйте позже.");else setMessage("Если этот адрес зарегистрирован, мы отправили ссылку. Проверьте почту, включая папку «Спам».");}catch{setError("Нет связи с сервером. Попробуйте позже.");}finally{setPending(false);}}
 return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6"><Link href="/login">← К входу</Link><h1 className="text-3xl font-semibold">Восстановление пароля</h1><p className="text-sm text-muted-foreground">Ссылка действует один час.</p><form className="grid gap-4" onSubmit={submit}><label className="grid gap-1 text-sm">Электронная почта<input name="email" type="email" autoComplete="email" className="rounded border bg-background p-3" required/></label><button disabled={pending} className="rounded bg-primary p-3 text-primary-foreground disabled:opacity-50">{pending?"Отправляем…":"Отправить ссылку"}</button></form>{message&&<p role="status">{message}</p>}{error&&<p role="alert" className="text-destructive">{error}</p>}</main>;
}
