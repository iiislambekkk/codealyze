"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Group, Panel, Separator } from "react-resizable-panels";
import { WorkspaceLeftTabs } from "@/components/workspace-left-tabs";
import { CurrentRun, type RunState } from "@/components/current-run";
import { SolutionEditor } from "@/components/solution-editor";
import { Code2, CircleCheck } from "lucide-react";

type Attempt = { aiStatus?: string; id: string; code: string; createdAt: string; status: string; score: number | null; results: unknown; feedback: string | null; teacherComment?: string | null };
export function StudentWorkspace({ id, userId, title, description, starterCode, dueAt, tests, attachments, attempts }: { id: string; userId: string; title: string; description: string; starterCode: string; dueAt: string | null; tests: { id: string; input: string; expected: string }[]; attachments: { id: string; name: string }[]; attempts: Attempt[] }) {
 const [tab, setTab] = useState("task");
 const [leftTab, setLeftTab] = useState("description");
 const router = useRouter();
 function openAttempt(attemptId: string) { router.push(`/student/assignments/${id}/attempts/${attemptId}`); }
 const [code, setCode] = useState(starterCode);
 const [desktop, setDesktop] = useState<boolean | null>(null);
 useEffect(() => { const query = window.matchMedia("(min-width: 768px)"); const update = () => setDesktop(query.matches); update(); query.addEventListener("change", update); return () => query.removeEventListener("change", update); }, []);
 const [live, setLive] = useState<RunState | null>(()=>attempts[0]?{...attempts[0],mode:"submit"}:null);
 const storedLayout=useSyncExternalStore(()=>()=>{},()=>{try{return localStorage.getItem(`codalyze:layout:${userId}`);}catch{return null;}},()=>null);
 let layout:{task:number;editor:number;results:number}|undefined;
 try{if(storedLayout)layout=JSON.parse(storedLayout);}catch{}
 const task = <WorkspaceLeftTabs id={id} title={title} description={description} dueAt={dueAt} tests={tests} attachments={attachments} attempts={attempts} code={code} onSelectAttempt={openAttempt} activeTab={leftTab} onTabChange={setLeftTab} />;
 const editor = <div className="flex h-full min-h-0 flex-col overflow-hidden bg-card"><div className="flex h-11 shrink-0 items-center gap-2 border-b bg-card px-4 text-sm font-medium"><Code2 size={16} className="text-emerald-600" />Код</div><SolutionEditor id={id} userId={userId} initialCode={starterCode} closed={Boolean(dueAt && new Date(dueAt) < new Date())} onResult={result=>{setLive(result);if(desktop===false&&["GRADED","PRACTICE","ERROR"].includes(result.status))setTab("results");}} onCodeChange={setCode} /></div>;
 const results = <div className="flex h-full min-h-0 flex-col overflow-hidden bg-card"><div className="flex h-11 shrink-0 items-center gap-2 border-b bg-card px-4 text-sm font-medium"><CircleCheck size={16} className="text-emerald-600" />Текущий запуск</div><div className="min-h-0 flex-1 overflow-y-auto"><CurrentRun run={live} /></div></div>;
 return <div className="flex h-full min-h-0 w-full flex-col"><div className="mb-3 flex shrink-0 gap-2 md:hidden" role="tablist" aria-label="Разделы рабочего места">{[["task","Условие"],["editor","Редактор"],["results","Результаты"]].map(([key,label])=><button key={key} role="tab" aria-selected={tab===key} onClick={()=>setTab(key)} className={`rounded-md border px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary ${tab===key?"bg-card font-semibold":"text-muted-foreground"}`}>{label}</button>)}</div>{desktop === false && <div className="min-h-0 flex-1 overflow-hidden rounded-lg border md:hidden">{tab==="task"?task:tab==="editor"?editor:results}</div>}{desktop === true && <div className="hidden h-full min-h-0 rounded-lg bg-muted/60 p-1 md:block"><Group orientation="horizontal" defaultLayout={layout ? {task:layout.task,work:layout.editor+layout.results} : undefined} onLayoutChanged={value=>{try{localStorage.setItem(`codalyze:layout:${userId}`,JSON.stringify({task:value.task,editor:(100-value.task)*0.6,results:(100-value.task)*0.4}));}catch{}}}><Panel id="task" defaultSize={47} minSize={25} className="overflow-hidden rounded-lg border">{task}</Panel><Separator className="w-2 cursor-col-resize focus-visible:outline-2 focus-visible:outline-primary" aria-label="Изменить ширину условия" /><Panel id="work" defaultSize={53} minSize={30}><Group orientation="vertical"><Panel id="editor" defaultSize={64} minSize={30} className="overflow-hidden rounded-lg border">{editor}</Panel><Separator className="h-2 cursor-row-resize focus-visible:outline-2 focus-visible:outline-primary" aria-label="Изменить высоту редактора" /><Panel id="results" defaultSize={36} minSize={15} className="overflow-hidden rounded-lg border">{results}</Panel></Group></Panel></Group></div>}</div>;
}
export function ResultCards({ results }: { results: unknown }) {
 if (!Array.isArray(results)) return null;
 const items = results as {hidden?:boolean;passed?:boolean;kind?:string;input?:string;expected?:string;stdout?:string;stderr?:string}[];
 return <div className="grid gap-2">{items.map((r,i)=><div key={i} className="rounded border p-3"><strong>{r.hidden?`Скрытая проверка ${i+1}`:`Открытый тест ${i+1}`} · {r.passed?"Пройден":"Не пройден"}</strong>{!r.hidden&&<div className="mt-2 text-sm"><p>Ввод: <code>{r.input}</code></p><p>Ожидалось: <code>{r.expected}</code></p><p>Получено: <code>{r.stdout || "—"}</code></p>{r.stderr&&<p>Ошибка: <code>{r.stderr}</code></p>}{r.kind&&<p>Причина: {r.kind}</p>}</div>}</div>)}</div>;
}


