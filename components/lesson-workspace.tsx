'use client';
import {Children,isValidElement,useEffect,useRef,useState,useSyncExternalStore} from 'react';
const storageKey='codalyze.lesson-ai-width';
const subscribe=(notify:()=>void)=>{window.addEventListener('storage',notify);window.addEventListener('lesson-ai-resize',notify);return()=>{window.removeEventListener('storage',notify);window.removeEventListener('lesson-ai-resize',notify);};};
const snapshot=()=>{try{const value=Number(localStorage.getItem(storageKey));return value>=280&&value<=640?value:360;}catch{return 360;}};
export function LessonWorkspace({aiOpen,structureOpen,children}:{aiOpen:boolean;structureOpen:boolean;children:React.ReactNode}){
 const ref=useRef<HTMLDivElement>(null),[draftWidth,setWidth]=useState<number|null>(null),[resizing,setResizing]=useState(false),[maxWidth,setMaxWidth]=useState(640);
 const storedWidth=useSyncExternalStore(subscribe,snapshot,()=>360);const width=draftWidth??storedWidth;
 const clamp=(value:number)=>Math.max(280,Math.min(maxWidth,value));
 useEffect(()=>{const element=ref.current;if(!element)return;const observer=new ResizeObserver(entries=>setMaxWidth(Math.max(280,Math.min(640,entries[0].contentRect.width*.45))));observer.observe(element);return()=>observer.disconnect();},[]);
 const persist=(value:number)=>{try{localStorage.setItem(storageKey,String(value));window.dispatchEvent(new Event('lesson-ai-resize'));}catch{}};
 const panes=Children.toArray(children).filter(isValidElement);
 return <div ref={ref} style={{'--lesson-ai-width':`${width}px`} as React.CSSProperties} className={aiOpen&&!structureOpen?'grid min-w-0 flex-1 items-start gap-3 xl:grid-cols-[48px_minmax(0,1fr)_12px_clamp(280px,var(--lesson-ai-width),45%)]':!aiOpen&&!structureOpen?'grid min-w-0 flex-1 items-start gap-3 xl:grid-cols-[48px_minmax(0,1fr)]':aiOpen?'grid min-w-0 flex-1 items-start gap-3 xl:grid-cols-[200px_minmax(0,1fr)_12px_clamp(280px,var(--lesson-ai-width),45%)] 2xl:grid-cols-[220px_minmax(0,1fr)_12px_clamp(280px,var(--lesson-ai-width),45%)]':'grid min-w-0 flex-1 items-start gap-5 xl:grid-cols-[220px_minmax(0,1fr)]'}>
 {panes[0]}{panes[1]}
 {aiOpen&&<div role="separator" aria-label="Ширина колонки ИИ — используйте стрелки влево и вправо" aria-orientation="vertical" aria-controls="lesson-ai-panel" aria-valuemin={280} aria-valuemax={Math.round(clamp(640))} aria-valuenow={Math.round(clamp(width))} tabIndex={0} title="Перетащите для изменения ширины. Двойной щелчок — сброс." className={`group sticky top-20 hidden h-[calc(100svh-7rem)] cursor-col-resize touch-none items-center justify-center rounded outline-none hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring xl:flex ${resizing?'bg-primary/10':''}`} onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);setResizing(true);}} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId)||!ref.current)return;setWidth(clamp(ref.current.getBoundingClientRect().right-e.clientX));}} onPointerUp={e=>{e.currentTarget.releasePointerCapture(e.pointerId);setResizing(false);persist(clamp(width));}} onPointerCancel={()=>setResizing(false)} onDoubleClick={()=>{setWidth(360);persist(360);}} onKeyDown={e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=clamp(e.key==='Home'?280:e.key==='End'?640:width+(e.key==='ArrowLeft'?24:-24));setWidth(next);persist(next);}}><span className="h-14 w-1 rounded-full bg-border transition-colors group-hover:bg-primary/50 group-focus-visible:bg-primary/50"/></div>}
 {panes[2]}
 </div>;
}
