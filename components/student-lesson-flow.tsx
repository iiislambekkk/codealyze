'use client';

import {Children, useEffect, useState, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, Check, BookOpen, Code2, ClipboardCheck, PanelLeftClose, PanelLeftOpen} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {useRouter} from 'next/navigation';

export type LessonStep = {id: string; title: string; type: 'theory'|'question'|'code'|'finish'; done: boolean};

export function StudentLessonFlow({lessonId, steps, children}: {lessonId: string; steps: LessonStep[]; children: ReactNode}) {
  const [active, setActive] = useState(0);
  const [structureOpen,setStructureOpen]=useState(true);
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const update = () => {if(document.visibilityState === 'visible' && Date.now()-last>30000){last=Date.now();router.refresh();}};
    window.addEventListener('focus',update);document.addEventListener('visibilitychange',update);
    return ()=>{window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',update);};
  },[router]);
  const panels = Children.toArray(children);
  useEffect(() => {
    const restore = () => {
      const id = window.location.hash.slice(1);
      const index = steps.findIndex(s => `block-${s.id}` === id);
      if(index >= 0) {setActive(index);try{localStorage.setItem(`codalyze:lesson:${lessonId}`,steps[index].id);}catch{}}
      else {
        try { const saved = localStorage.getItem(`codalyze:lesson:${lessonId}`); const at = steps.findIndex(s => s.id === saved); if(at >= 0) setActive(at); } catch {}
      }
    };
    restore(); window.addEventListener('hashchange', restore);
    return () => window.removeEventListener('hashchange', restore);
  }, [lessonId, steps]);
  function select(index: number) {
    setActive(index);
    try { localStorage.setItem(`codalyze:lesson:${lessonId}`, steps[index].id); } catch {}
    history.replaceState(null, '', `#block-${steps[index].id}`);
    document.getElementById('lesson-step-heading')?.focus({preventScroll: true});
  }
  const step = steps[active];
  if(!step) return null;
  const checks = steps.filter(s=>s.type==='question'||s.type==='code');
  const checked = checks.filter(s=>s.done).length;
  const labels = {theory:'Теория',question:'Проверка понимания',code:'Практика Python',finish:'Подведём итоги'};
  return <div className={`grid min-w-0 items-start gap-6 ${structureOpen?'lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10':'lg:grid-cols-[2.75rem_minmax(0,1fr)]'}`}>
    <aside className="min-w-0 lg:sticky lg:top-6">
      <div className={`flex items-center gap-2 ${structureOpen?'mb-4 justify-between px-1':''}`}>
        {structureOpen&&<p className="text-sm font-semibold">В этом уроке</p>}
        <Button type="button" variant="ghost" aria-expanded={structureOpen} aria-controls="student-lesson-structure" aria-label={structureOpen?'Свернуть структуру урока':'Показать структуру урока'} title={structureOpen?'Свернуть структуру':'Показать структуру'} className={structureOpen?'shrink-0 px-2':'h-11 px-3'} onClick={()=>setStructureOpen(open=>!open)}>{structureOpen?<PanelLeftClose className="size-4"/>:<PanelLeftOpen className="size-4"/>}<span className={structureOpen?'text-xs':'text-xs lg:sr-only'}>{structureOpen?'Свернуть':'Структура урока'}</span></Button>
      </div>
      <div id="student-lesson-structure" hidden={!structureOpen}>
      <label className="grid gap-2 text-xs font-medium text-muted-foreground lg:hidden">Перейти к разделу
        <select aria-label="Выбрать шаг урока" className="h-12 w-full min-w-0 rounded-xl border bg-card px-4 text-sm text-foreground" value={active} onChange={event=>select(Number(event.target.value))}>{steps.map((s,i)=><option key={s.id} value={i}>{i+1}. {s.title}{s.done?' · Выполнено':''}</option>)}</select>
      </label>
      <nav aria-label="Шаги урока" className="hidden max-h-[65svh] overflow-y-auto pr-3 lg:block">
        <ol className="grid gap-1">{steps.map((s,index) => {
          const Icon = s.type === 'code' ? Code2 : s.type === 'question' ? ClipboardCheck : BookOpen;
          return <li key={s.id}><button type="button" aria-current={active===index?'step':undefined} onClick={()=>select(index)} className={`group flex w-full min-w-0 items-start gap-3 rounded-xl p-3 text-left transition-colors ${active===index?'bg-primary/10 text-primary':'text-muted-foreground hover:bg-muted/70 hover:text-foreground'}`}>
            <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium ${s.done?'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400':active===index?'border-primary bg-primary text-primary-foreground':'border-border'}`}>{s.done?<Check className="size-3.5"/>:String(index+1).padStart(2,'0')}</span>
            <span className="min-w-0 pt-0.5"><span className="block break-words text-sm font-medium leading-5">{s.title}</span><span className="mt-1 flex items-center gap-1.5 text-[11px] opacity-70"><Icon className="size-3"/>{s.done?'Выполнено':labels[s.type]}</span></span>
          </button></li>;
        })}</ol>
      </nav>
      {checks.length>0&&<div className="mt-6 hidden border-t px-3 pt-5 lg:block"><div className="flex justify-between text-xs"><span className="text-muted-foreground">Вопросы и практика</span><span className="font-medium tabular-nums">{checked} / {checks.length}</span></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{width:`${checked/checks.length*100}%`}}/></div><p className="mt-3 text-xs leading-5 text-muted-foreground">К любому разделу можно вернуться.</p></div>}
      </div>
    </aside>
    <div className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-9"><p id="lesson-step-heading" tabIndex={-1} className="text-sm font-medium outline-none">{labels[step.type]}</p><span className="text-xs tabular-nums text-muted-foreground">{active+1} из {steps.length}</span></header>
      <article className="min-w-0 px-5 py-7 sm:px-9 sm:py-10">{panels[active]}</article>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t bg-muted/15 px-5 py-5 sm:px-9"><Button variant="ghost" disabled={active===0} onClick={()=>select(active-1)}><ArrowLeft className="size-4"/>Назад</Button>{active<steps.length-1&&<Button className="h-auto max-w-full gap-3 py-2.5" onClick={()=>select(active+1)}><span className="min-w-0 text-left"><span className="block text-[10px] font-normal opacity-75">Далее</span><span className="block max-w-60 truncate text-sm">{steps[active+1].title}</span></span><ArrowRight className="size-4 shrink-0"/></Button>}</footer>
    </div>
  </div>;
}
