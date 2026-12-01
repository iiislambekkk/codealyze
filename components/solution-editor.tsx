"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { RunState } from "@/components/current-run";
import { EditorSettings, defaultEditorPreferences, type EditorPreferences } from "@/components/editor-settings";


const Editor = dynamic(() => import("@monaco-editor/react"), { ssr: false, loading: () => <p>Загрузка редактора…</p> });
type State = RunState;
export function SolutionEditor({ id, userId, initialCode, closed, onResult, onCodeChange }: { id: string; userId: string; initialCode: string; closed: boolean; onResult?: (result: State) => void; onCodeChange?: (code: string) => void }) {
 const router = useRouter(); const key = `codalyze:${userId}:${id}`; const pendingKey = `codalyze:pending:${userId}:${id}`;
 const [code,setCode]=useState(initialCode), [revision,setRevision]=useState(0), [busy,setBusy]=useState(false), [error,setError]=useState(""), [result,setResult]=useState<State|null>(null);
 const [preferences,setPreferences]=useState<EditorPreferences>(defaultEditorPreferences);
 const codeRef=useRef(code), revisionRef=useRef(0), active=useRef(true), pollRef=useRef<AbortController|null>(null), initialized=useRef(false);
 useEffect(()=>{codeRef.current=code},[code]);
 useEffect(()=>{revisionRef.current=revision},[revision]);
 useEffect(()=>{active.current=true; const stored=localStorage.getItem(`codalyze:editor:${userId}`); if(stored){try{const p=JSON.parse(stored);queueMicrotask(()=>{if(active.current)setPreferences({...defaultEditorPreferences,...p})});}catch{}}
  const local=localStorage.getItem(key); fetch(`/api/assignments/${id}/draft`,{cache:"no-store"}).then(async r=>{if(!r.ok)throw Error("Серверный черновик недоступен");return r.json()}).then(d=>{if(!active.current)return;const server=d?.code??initialCode;const latest=localStorage.getItem(key);const next=latest!==null&&latest!==server?latest:server;setCode(next);codeRef.current=next;onCodeChange?.(next);setRevision(d?.revision??0);revisionRef.current=d?.revision??0;initialized.current=true}).catch(()=>{if(!active.current)return;const latest=localStorage.getItem(key)??local;if(latest!==null){setCode(latest);codeRef.current=latest;onCodeChange?.(latest)}initialized.current=true});
  const pending=localStorage.getItem(pendingKey);if(pending)void continueCheck(pending);
  const online=()=>{const p=localStorage.getItem(pendingKey);if(p)void continueCheck(p);if(initialized.current)setCode(c=>{codeRef.current=c;return c})}; window.addEventListener("online",online);
  return()=>{active.current=false;pollRef.current?.abort();window.removeEventListener("online",online)};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[id,userId]);
 useEffect(()=>{if(!initialized.current)return;const timer=setTimeout(async()=>{try{const response=await fetch(`/api/assignments/${id}/draft`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,revision:revisionRef.current})});const data=await response.json();if(response.status===409){revisionRef.current=data.current.revision;setRevision(data.current.revision);return}if(!response.ok)throw Error(data.error);revisionRef.current=data.revision;setRevision(data.revision)}catch{}},900);return()=>clearTimeout(timer)},[code,id,revision]);
 function edit(next:string){setCode(next);codeRef.current=next;onCodeChange?.(next);try{localStorage.setItem(key,next)}catch{}}
 async function continueCheck(submissionId:string, mode?:"run"|"submit"){
  pollRef.current?.abort();
  const controller=new AbortController();
  pollRef.current=controller;
  setBusy(true);
  try {
   for(let step=0;step<100&&active.current;step++){
    const response=await fetch(`/api/submissions/${submissionId}`,{cache:"no-store",signal:controller.signal});
    if(!response.ok)throw Error("Unable to check run status");
    const state=await response.json() as State;
    const progress={...state,mode:mode ?? state.mode};
    setResult(progress);
    onResult?.(progress);
    if(["GRADED","PRACTICE","ERROR"].includes(state.status)){
     localStorage.removeItem(pendingKey);
     localStorage.setItem(`codalyze:last:${userId}:${id}`,submissionId);
     router.refresh();
     if(state.status==="GRADED"||state.status==="PRACTICE")void analyze(submissionId,progress);
     return;
    }
    if(!["QUEUED","RUNNING"].includes(state.status))throw Error("Unknown run status");
    const advance=await fetch(`/api/submissions/${submissionId}`,{method:"POST",signal:controller.signal});
    const advanceState=await advance.json().catch(()=>({}));
    if(!advance.ok){
     const latest=await fetch(`/api/submissions/${submissionId}`,{cache:"no-store",signal:controller.signal}).then(r=>r.ok?r.json():null).catch(()=>null);
     const message=advanceState.error||"Сервис проверки временно недоступен.";
     const failed={...progress,...latest,status:"ERROR",error:message};
     setResult(failed);onResult?.(failed);setError(message);
     localStorage.removeItem(pendingKey);
     return;
    }
    if(advanceState.busy)await new Promise(resolve=>setTimeout(resolve,200));
   }
   throw Error("Check is taking longer than expected. Refresh to resume.");
  }catch(cause){
   if(!controller.signal.aborted){
    const message=cause instanceof Error?cause.message:"Connection error";
    setError(message);
    onResult?.({id:submissionId,status:"ERROR",score:null,results:null,feedback:null,error:message,mode});
   }
  }finally{if(active.current)setBusy(false)}
 }
 async function analyze(submissionId:string, state:State){
  const processing={...state,aiStatus:"PROCESSING"};
  setResult(processing);onResult?.(processing);
  try{
   const response=await fetch(`/api/submissions/${submissionId}/analysis`,{method:"POST"});
   const data=await response.json();
   if(response.ok&&data.aiStatus==="READY"){
    const ready={...state,feedback:data.feedback??null,aiStatus:"READY"};
    setResult(ready);onResult?.(ready);router.refresh();return;
   }
   if(response.status===202){
    for(let attempt=0;attempt<20;attempt++){
     await new Promise(resolve=>setTimeout(resolve,1000));
     const check=await fetch(`/api/submissions/${submissionId}`,{cache:"no-store"});
     if(!check.ok)break;
     const latest=await check.json();
     if(latest.aiStatus==="READY"||latest.aiStatus==="UNAVAILABLE"){
      const updated={...state,feedback:latest.feedback??null,aiStatus:latest.aiStatus};
      setResult(updated);onResult?.(updated);router.refresh();return;
     }
    }
   }
   const unavailable={...state,aiStatus:"UNAVAILABLE"};
   setResult(unavailable);onResult?.(unavailable);
  }catch{
   const unavailable={...state,aiStatus:"UNAVAILABLE"};
   setResult(unavailable);onResult?.(unavailable);
  }
 }
 async function execute(mode:"run"|"submit"){
  setBusy(true);setError("");setResult(null);
  onResult?.({status:"QUEUED",score:null,results:[],feedback:null,mode});
  try{
   const requestKey=crypto.randomUUID();
   const response=await fetch(`/api/assignments/${id}/execute`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,mode,requestKey})});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||"Check unavailable");
   localStorage.setItem(pendingKey,data.id);
   onResult?.({id:data.id,status:data.status,score:null,results:[],feedback:null,mode});
   await continueCheck(data.id,mode);
  }catch(cause){
   const message=cause instanceof Error?cause.message:"Connection error";
   setError(message);
   onResult?.({status:"ERROR",score:null,results:[],feedback:null,error:message,mode});
  }finally{setBusy(false)}
 }
 async function retry(){const last=localStorage.getItem(`codalyze:last:${userId}:${id}`);if(!last)return;const response=await fetch(`/api/submissions/${last}/retry`,{method:"POST"});const data=await response.json();if(!response.ok){setError(data.error);return}localStorage.setItem(pendingKey,last);await continueCheck(last)}
 function updatePreferences(next: EditorPreferences) { setPreferences(next); localStorage.setItem(`codalyze:editor:${userId}`, JSON.stringify(next)); }
 function shortcut(event: React.KeyboardEvent<HTMLElement>) {
  if (!event.ctrlKey || event.altKey || event.shiftKey || busy) return;
  if (preferences.runShortcut && event.key === "`") { event.preventDefault(); void execute("run"); }
  if (preferences.submitShortcut && event.key === "Enter" && !closed) { event.preventDefault(); void execute("submit"); }
 }
 return <section onKeyDownCapture={shortcut} className="flex h-full min-h-0 flex-col gap-3 p-4">
  <div className="flex shrink-0 items-center gap-2 border-b bg-card py-2"><h2 className="mr-auto font-semibold">Python</h2><EditorSettings value={preferences} onChange={updatePreferences} /><button disabled={busy} onClick={() => execute("run")} className="rounded border px-4 py-2 disabled:opacity-50">Проверить код</button><button disabled={busy || closed} onClick={() => execute("submit")} className="rounded bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Отправить решение</button></div>
  <div className="min-h-0 flex-1 overflow-hidden rounded border"><Editor height="100%" language="python" theme={preferences.theme} value={code} onChange={value => edit(value ?? "")} options={{minimap:{enabled:false},fontSize:preferences.fontSize,fontFamily:preferences.fontFamily,fontLigatures:preferences.fontLigatures,tabSize:preferences.tabSize,insertSpaces:true,wordWrap:preferences.wordWrap ? "on" : "off",lineNumbers:preferences.relativeLineNumbers ? "relative" : "on",cursorBlinking:preferences.cursorBlinking ? "blink" : "solid",automaticLayout:true}} /></div>
  {closed && <p>Срок сдачи истёк. Пробные запуски доступны.</p>}{busy && <p role="status">Выполняется проверка…</p>}{error && <p role="alert" className="text-destructive">{error}</p>}{result?.failureKind && <button onClick={retry} className="rounded border px-3 py-2">Повторить проверку</button>}
 </section>;
}





