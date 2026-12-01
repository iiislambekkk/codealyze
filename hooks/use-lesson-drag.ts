'use client';
import {useEffect,useRef,useState} from 'react';
import type {LessonBlock} from '@/lib/lesson-blocks';
export function reorderLessonBlocks(blocks:LessonBlock[],source:string,target:string,after:boolean){
 if(source===target)return blocks;
 const item=blocks.find(b=>b.id===source);if(!item||!blocks.some(b=>b.id===target))return blocks;
 const next=blocks.filter(b=>b.id!==source);next.splice(next.findIndex(b=>b.id===target)+(after?1:0),0,item);return next;
}
export function useLessonDrag(blocks:LessonBlock[],onReorder:(blocks:LessonBlock[])=>void){
 const [source,setSource]=useState<string|null>(null),[drop,setDrop]=useState<{id:string;after:boolean}|null>(null),[announcement,setAnnouncement]=useState('');
 const blocksRef=useRef(blocks),callback=useRef(onReorder),gesture=useRef<{id:string;x:number;y:number;pointerId:number;active:boolean;drop:{id:string;after:boolean}|null}|null>(null);
 useEffect(()=>{blocksRef.current=blocks;callback.current=onReorder;});
 useEffect(()=>{
 let frame=0;let y=0;let x=0;
 const locate=(x:number,y:number)=>{const g=gesture.current;if(!g?.active)return;const el=document.elementsFromPoint(x,y).map(e=>e.closest<HTMLElement>('[data-lesson-block-id]')).find(e=>e&&e.dataset.lessonBlockId!==g.id);if(!el){g.drop=null;setDrop(null);return;}const r=el.getBoundingClientRect();const target={id:el.dataset.lessonBlockId!,after:y>r.top+r.height/2};g.drop=target;setDrop(target);};
 const scroll=()=>{if(!gesture.current?.active)return;const delta=y<80?-14:y>innerHeight-80?14:0;if(delta){window.scrollBy(0,delta);locate(x,y);}frame=requestAnimationFrame(scroll);};
 const move=(e:PointerEvent)=>{const g=gesture.current;if(!g||e.pointerId!==g.pointerId)return;if(!g.active&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<6)return;if(!g.active){g.active=true;setSource(g.id);setAnnouncement('Перенос блока. Escape — отменить.');frame=requestAnimationFrame(scroll);}e.preventDefault();y=e.clientY;x=e.clientX;locate(e.clientX,e.clientY);};
 const finish=(e?:PointerEvent)=>{const g=gesture.current;if(!g||(e&&e.pointerId!==g.pointerId))return;cancelAnimationFrame(frame);if(e?.type==='pointerup'&&g.active&&g.drop){const next=reorderLessonBlocks(blocksRef.current,g.id,g.drop.id,g.drop.after);if(next!==blocksRef.current){callback.current(next);setAnnouncement(`Блок перемещён на позицию ${next.findIndex(b=>b.id===g.id)+1}.`);}}gesture.current=null;setSource(null);setDrop(null);};
 const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&gesture.current){e.preventDefault();finish();setAnnouncement('Перенос отменён.');}};
 window.addEventListener('pointermove',move,{passive:false});window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);window.addEventListener('keydown',key);
 return()=>{cancelAnimationFrame(frame);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',finish);window.removeEventListener('pointercancel',finish);window.removeEventListener('keydown',key);};
 },[]);
 const handleProps=(id:string)=>({onPointerDown:(e:React.PointerEvent)=>{if(e.button!==0)return;e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);gesture.current={id,x:e.clientX,y:e.clientY,pointerId:e.pointerId,active:false,drop:null};},onKeyDown:(e:React.KeyboardEvent)=>{if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();const at=blocks.findIndex(b=>b.id===id),to=at+(e.key==='ArrowUp'?-1:1);if(to<0||to>=blocks.length)return;callback.current(reorderLessonBlocks(blocks,id,blocks[to].id,to>at));setAnnouncement(`Блок перемещён на позицию ${to+1}.`);},tabIndex:0,role:'button' as const,'aria-label':'Переместить блок. Перетащите или используйте стрелки вверх и вниз.',style:{touchAction:'none',cursor:source===id?'grabbing':'grab'}});
 const blockProps=(id:string)=>({'data-lesson-block-id':id,style:{opacity:source===id ? 0.5 : 1,boxShadow:drop?.id===id?`0 ${drop.after?'3px':'-3px'} 0 0 var(--primary)`:undefined}});
 return {handleProps,blockProps,announcement,source};
}
