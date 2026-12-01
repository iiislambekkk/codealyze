import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import {ArrowUpRight, CheckCircle2, Code2, LockKeyhole} from 'lucide-react';

type Props = {
  id:string; lessonId:string; title:string; description:string; required:boolean;
  passingScore:number; assignmentId?:string;
  result?:{score:number|null; published:boolean; latest?:{status:string}};
};

export function StudentLessonTask({id,lessonId,title,description,required,passingScore,assignmentId,result}:Props){
  const passed=result?.score!=null&&result.score>=passingScore;
  return <section id={`block-${id}`} className="min-w-0">
    <div className="mb-5 flex flex-wrap items-center gap-3"><span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground"><Code2 className="size-4"/>Python</span><span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">{required?'Обязательная задача':'Дополнительная практика'}</span></div>
    <h2 className="break-words text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
    <div className="mt-6 space-y-4 break-words text-base leading-8 text-foreground/85 [&_p]:my-3 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_pre]:overflow-auto [&_pre]:rounded-xl [&_pre]:bg-muted [&_pre]:p-4 [&_code]:font-mono [&_code]:text-sm [&_a]:text-primary"><ReactMarkdown>{description}</ReactMarkdown></div>
    <div className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-xl border bg-muted/20 p-5"><div><p className="text-xs text-muted-foreground">{required?'Для зачёта задачи':'Практика по желанию'}</p><p className="mt-1 text-sm font-medium">{required?`Наберите ${passingScore} из 100 баллов`:'Не влияет на завершение урока'}</p></div><div>{result?.score!=null?<><p className="text-xs text-muted-foreground">Ваш результат</p><p className="mt-1 flex items-center gap-2 text-sm font-semibold"><span className="tabular-nums">{result.score} / 100</span>{passed?<span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="size-4"/>Зачтено</span>:required?<span className="font-normal text-muted-foreground">Нужно доработать</span>:null}</p></>:<p className="text-sm text-muted-foreground">{result?.latest?.status==='RUNNING'||result?.latest?.status==='QUEUED'?'Решение проверяется…':result?.latest?.status==='ERROR'?'Проверка прервана. Отправьте решение ещё раз.':'Вы ещё не отправляли решение'}</p>}</div></div>
    {result?.published&&assignmentId?<div className="mt-7"><Link href={`/student/assignments/${assignmentId}?lesson=${lessonId}`} className="inline-flex min-h-11 w-full items-center justify-center gap-3 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto">{result.latest?'Продолжить решение':'Перейти к решению'}<ArrowUpRight className="size-4"/></Link><p className="mt-3 text-xs leading-5 text-muted-foreground">Откроется редактор кода. Из него можно вернуться на этот шаг.</p></div>:<p className="mt-6 flex items-start gap-2 text-sm leading-6 text-muted-foreground"><LockKeyhole className="mt-1 size-4 shrink-0"/>Задача пока недоступна. Сообщите преподавателю.{!required?' Урок можно завершить без неё.':''}</p>}
  </section>;
}
