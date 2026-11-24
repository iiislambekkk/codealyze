import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <main role="status" aria-label="Загрузка страницы" className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8">
    <div className="mb-8 flex items-center justify-between gap-4"><div className="space-y-3"><Skeleton className="h-8 w-56" /><Skeleton className="h-4 w-72 max-w-full" /></div><Skeleton className="h-10 w-28" /></div>
    <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map(item => <div key={item} className="space-y-4 rounded-lg border bg-card p-5"><Skeleton className="h-4 w-24" /><Skeleton className="h-9 w-16" /><Skeleton className="h-4 w-36 max-w-full" /></div>)}</div>
    <div className="mt-8 space-y-4 rounded-lg border bg-card p-5"><Skeleton className="h-6 w-40" />{[0, 1, 2].map(item => <Skeleton key={item} className="h-12 w-full" />)}</div>
    <span className="sr-only">Загрузка…</span>
  </main>;
}
