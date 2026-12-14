import Link from "next/link";
import {notFound} from "next/navigation";
import {requireRole} from "@/lib/auth-session";
import {prisma} from "@/lib/prisma";
import {gradeState} from "@/lib/gradebook";
import {assessedTests,compareTests} from "@/lib/assessment";
import {FormDialog} from "@/components/form-dialog";
import {AiFeedback} from "@/components/ai-feedback";
import {TestResults} from "@/components/gradebook-results";
import {saveGrade,saveExtension,saveComment,regrade} from "@/lib/gradebook-actions";
export default async function Page({params}:{params:Promise<{assignmentId:string;studentId:string}>}) {
 const {user}=await requireRole("TEACHER");const {assignmentId,studentId}=await params;
 const assignment=await prisma.assignment.findFirst({where:{id:assignmentId,classroom:{teacherId:user.id,members:{some:{studentId}}}},select:{title:true,classroomId:true,dueAt:true,published:true}});if(!assignment)notFound();
 const [student,attempts,entry,extension,changes]=await Promise.all([
 prisma.user.findUnique({where:{id:studentId},select:{name:true,email:true}}),
 prisma.submission.findMany({where:{assignmentId,studentId,kind:"SUBMISSION"},orderBy:[{createdAt:"desc"},{id:"desc"}],select:{id:true,status:true,score:true,code:true,results:true,feedback:true,aiStatus:true,createdAt:true,teacherComment:true,reviewedAt:true,origin:true,sourceSubmissionId:true,versionId:true,version:{select:{number:true}}}}),
 prisma.gradeEntry.findUnique({where:{assignmentId_studentId:{assignmentId,studentId}}}),
 prisma.deadlineExtension.findUnique({where:{assignmentId_studentId:{assignmentId,studentId}}}),
 prisma.gradeChange.findMany({where:{assignmentId,studentId},orderBy:{createdAt:"desc"},take:50,include:{actor:{select:{name:true}}}})
 ]);if(!student)notFound();const result=gradeState(attempts,entry?.overrideScore,entry?.overrideVersion);
 const manual=entry?.overrideScore!=null&&entry.overrideVersion===result.version;
 const bestTests=assessedTests(result.best?.results);
 const previousByAttempt=new Map<string, { attempt: (typeof attempts)[number]; number: number }>();
 const latestByVersion=new Map<string, { attempt: (typeof attempts)[number]; number: number }>();
 for(const [index, attempt] of [...attempts].reverse().entries()){
   if(attempt.origin!=="ORIGINAL"||attempt.status!=="GRADED"||attempt.score===null||!attempt.versionId)continue;
   const previous=latestByVersion.get(attempt.versionId);
   if(previous)previousByAttempt.set(attempt.id,previous);
   latestByVersion.set(attempt.versionId,{attempt,number:index+1});
 }
 const date=(value:Date|null|undefined)=>value?.toLocaleString("ru-RU",{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"})??"Не установлен";
 const identity=<><input type="hidden" name="assignmentId" value={assignmentId}/><input type="hidden" name="studentId" value={studentId}/></>;
 const field="grid gap-2 text-sm font-medium";
 const input="w-full rounded-md border bg-background px-3 py-2 text-sm font-normal";
 return <main className="mx-auto grid w-full min-w-0 max-w-5xl gap-6 pb-10">
 <Link className="w-fit text-sm text-muted-foreground hover:text-foreground" href={`/teacher/classes/${assignment.classroomId}?tab=gradebook&assignment=${assignmentId}`}>← Вернуться в журнал</Link>
 <header className="grid gap-2"><p className="text-sm text-muted-foreground">Работа ученика</p><h1 className="break-words text-2xl font-semibold sm:text-3xl">{student.name}</h1><p className="break-all text-sm text-muted-foreground">{student.email}</p><Link href={`/teacher/assignments/${assignmentId}`} className="mt-1 w-fit break-words text-primary hover:underline">{assignment.title}</Link>{assignment.published&&<Link href={`/teacher/assignments/${assignmentId}?rubric=1`} className="w-fit text-sm text-primary hover:underline">Рубрика оценивания</Link>}</header>
 <section className="grid gap-5 rounded-xl border bg-card p-5 sm:grid-cols-[1fr_auto]">
 <div><h2 className="text-sm font-medium text-muted-foreground">Итоговая оценка</h2><p className="mt-2"><span className="text-4xl font-semibold tabular-nums">{result.score??"—"}</span><span className="ml-2 text-sm text-muted-foreground">/ 100</span></p><p className="mt-2 text-sm text-muted-foreground">{manual&&"Ручная оценка · "}По тестам: {result.automatic??"нет оценки"}{bestTests.length>0&&` · Пройдено ${bestTests.filter(t=>t.passed).length} из ${bestTests.length}`}</p><p className="mt-3 text-sm">Последняя проверка: {result.state}</p>{result.mixedVersions&&<p className="mt-2 text-xs text-muted-foreground">Есть попытки на разных версиях тестов. Итог учитывает последнюю оценённую версию.</p>}</div>
 <div className="flex flex-wrap items-start gap-2 sm:justify-end"><FormDialog title="Изменить оценку" description="Ручная оценка заменит автоматическую для текущей оценённой версии. Оставьте балл пустым, чтобы вернуть автоматическую оценку." trigger="Изменить оценку" submitLabel="Сохранить оценку" action={saveGrade}>{identity}<label className={field}>Балл от 0 до 100<input className={input} name="score" type="number" min="0" max="100" step="1" defaultValue={manual?entry?.overrideScore??"":""}/></label><label className={field}>Причина изменения<textarea className={input} name="reason" required minLength={3} maxLength={1000}/></label></FormDialog></div>
 <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm sm:col-span-2"><div className="grid gap-1"><p>Срок задания: {date(assignment.dueAt)}</p><p className="text-muted-foreground">Индивидуальный срок: {date(extension?.dueAt)}</p></div><FormDialog title="Индивидуальный срок" description="Установите для этого ученика новый срок сдачи и укажите причину." trigger="Изменить срок" submitLabel="Сохранить срок" action={saveExtension}>{identity}<label className={field}>Новый срок<input className={input} name="dueAt" type="datetime-local" required/></label><label className={field}>Причина<textarea className={input} name="reason" required minLength={3} maxLength={1000}/></label></FormDialog></div>
 </section>
 {changes.length>0&&<details className="rounded-xl border bg-card p-5"><summary className="cursor-pointer text-sm font-medium">История изменения оценки · {changes.length}</summary><ul className="mt-4 divide-y text-sm">{changes.map(c=><li key={c.id} className="grid gap-1 py-3"><p className="font-medium">{c.oldScore??"Автоматическая"} → {c.newScore??"Автоматическая"}</p><p className="whitespace-pre-wrap break-words">{c.reason}</p><p className="text-xs text-muted-foreground">{c.actor.name} · {date(c.createdAt)}</p></li>)}</ul></details>}
 <section className="grid min-w-0 gap-4"><div><h2 className="text-xl font-semibold">Попытки · {attempts.length}</h2><p className="mt-1 text-sm text-muted-foreground">Сначала новые. Итоговый балл сохраняется, пока новая попытка проверяется.</p></div>
 {!attempts.length&&<p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Ученик ещё не отправлял решение.</p>}
 {attempts.map((s,index)=>{
 const tests=assessedTests(s.results);
 const previous=previousByAttempt.get(s.id);
 const delta=previous&&s.score!==null&&previous.attempt.score!==null?s.score-previous.attempt.score:null;
 const comparison=previous?compareTests(assessedTests(previous.attempt.results),tests):null;
 return <article id={`attempt-${s.id}`} key={s.id} className="min-w-0 overflow-hidden rounded-xl border bg-card"><details open={index===0}><summary className="cursor-pointer p-5"><span className="inline-flex max-w-full flex-wrap items-center gap-x-4 gap-y-2 align-middle"><span className="font-semibold">Попытка {attempts.length-index}</span><span className="text-sm text-muted-foreground">{date(s.createdAt)}</span><span className="rounded-md bg-muted px-2 py-1 text-xs">{({GRADED:"Проверено",ERROR:"Ошибка проверки",RUNNING:"Проверяется",QUEUED:"В очереди"} as Record<string,string>)[s.status]??"Ожидает проверки"}</span><span className="text-sm font-semibold">{s.score==null?"нет оценки":`${s.score}/100`}</span>{delta!==null&&<span className={`text-xs font-medium ${delta>0?"text-primary":delta<0?"text-destructive":"text-muted-foreground"}`}>{delta>0?"+":""}{delta} баллов</span>}</span></summary>
 <div className="grid min-w-0 gap-5 border-t p-5"><p className="text-xs leading-5 text-muted-foreground">{s.origin==="REEVALUATION"?"Проверка на новых тестах · не влияет на итоговую оценку":s.origin==="RECHECK"?"Повторная проверка исходной версии":s.origin==="LEGACY_UNKNOWN"?"Историческая отправка · версия неизвестна":"Решение ученика"} · Версия тестов: {s.version?.number??"неизвестна"}</p>
 {previous&&comparison&&<section className="grid gap-2 rounded-lg border p-4 text-sm">
   <h3 className="font-semibold">Изменения с попытки {previous.number}</h3>
   <p className="text-muted-foreground">На той же версии тестов · {previous.attempt.score} → {s.score} баллов</p>
   {comparison.fixed.length>0&&<p>Теперь пройдены тесты: {comparison.fixed.join(", ")}</p>}
   {comparison.regressed.length>0&&<p className="text-destructive">Перестали проходить тесты: {comparison.regressed.join(", ")}</p>}
   {previous.attempt.code!==s.code&&<details className="min-w-0"><summary className="cursor-pointer font-medium">Показать предыдущий код</summary><pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-muted p-3 text-xs" tabIndex={0}><code>{previous.attempt.code}</code></pre></details>}
 </section>}
 <TestResults tests={tests}/>
 <div className="min-w-0"><h3 className="mb-3 text-sm font-semibold">Код решения</h3><pre className="max-h-[32rem] overflow-auto rounded-lg bg-muted p-4 text-xs leading-6" tabIndex={0}><code>{s.code}</code></pre></div>
 {s.status==="GRADED"&&<AiFeedback id={s.id} feedback={s.feedback} status={s.aiStatus} code={s.code} teacherView/>}
 <div className="grid gap-3 border-t pt-4"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-sm font-semibold">Комментарий преподавателя</h3><FormDialog title="Комментарий к работе" description="Комментарий будет виден ученику. Сохранение также отметит работу как просмотренную." trigger={s.teacherComment?"Изменить комментарий":"Добавить комментарий"} submitLabel="Сохранить комментарий" action={saveComment}><input type="hidden" name="submissionId" value={s.id}/><label className={field}>Комментарий<textarea className={input} name="comment" rows={5} maxLength={4000} defaultValue={s.teacherComment??""}/></label></FormDialog></div><p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">{s.teacherComment||"Комментария пока нет"}</p>{s.reviewedAt&&<p className="text-xs text-muted-foreground">Просмотрено {date(s.reviewedAt)}</p>}</div>
 {["GRADED","ERROR"].includes(s.status)&&<div className="flex flex-wrap gap-2 border-t pt-4"><FormDialog title="Повторная проверка" description="Код будет проверен в Sandbox. Проверка исходной версии учитывается в журнале; проверка на последних опубликованных тестах служит только для сравнения." trigger="Перепроверить решение" submitLabel="Запустить проверку" action={regrade}><input type="hidden" name="submissionId" value={s.id}/><label className={field}>Тесты<select name="mode" className={input} defaultValue={s.version?"original":"latest"}>{s.version&&<option value="original">Исходная версия · влияет на оценку</option>}<option value="latest">Последняя версия · без изменения оценки</option></select></label></FormDialog></div>}
 </div></details></article>;})}
 </section></main>;
}
