"use client";
export default function ErrorPage({ reset }: { reset: () => void }) { return <main className="mx-auto grid max-w-xl gap-4 p-8"><h1 className="text-2xl">Не удалось загрузить страницу</h1><p>Проверьте соединение и повторите попытку. Если ошибка повторяется, обратитесь к администратору.</p><button className="rounded border p-3" onClick={reset}>Повторить</button></main>; }
