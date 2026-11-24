import Link from 'next/link';
import { Button } from '@/components/ui/button';
export default function NotFound() { return <main className="mx-auto grid max-w-xl gap-4 p-8"><h1 className="text-2xl font-semibold">Страница не найдена</h1><p className="text-muted-foreground">Проверьте адрес или вернитесь на главную.</p><Button render={<Link href="/" />} className="w-fit">На главную</Button></main>; }
