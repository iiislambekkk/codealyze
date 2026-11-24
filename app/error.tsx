'use client';
import { Button } from '@/components/ui/button';
export default function ErrorPage({ reset }: { reset: () => void }) { return <main className="mx-auto grid max-w-xl gap-4 p-8"><h1 className="text-2xl font-semibold">Не удалось загрузить страницу</h1><p className="text-muted-foreground">Проверьте соединение и повторите попытку.</p><Button onClick={reset} className="w-fit">Повторить</Button></main>; }
