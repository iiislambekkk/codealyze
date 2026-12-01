'use client';
import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {Dialog,DialogTrigger,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {StatusForm,SubmitButton} from '@/components/status-form';
export function FormDialog({title,description,trigger,submitLabel,action,children,open:controlled,onOpenChange,onSuccess,disabled=false,triggerVariant='outline'}:{title:string;description:string;trigger?:string;submitLabel:string;action:(data:FormData)=>Promise<unknown>;children:React.ReactNode;open?:boolean;onOpenChange?:(open:boolean)=>void;onSuccess?:()=>void;disabled?:boolean;triggerVariant?:'default'|'outline'}){
 const [local,setLocal]=useState(false),[pending,setPending]=useState(false);const open=controlled??local;
 const setOpen=(value:boolean)=>{if(!pending){setLocal(value);onOpenChange?.(value);}};
 return <Dialog open={open} onOpenChange={setOpen}>{trigger&&<DialogTrigger disabled={disabled} render={<Button variant={triggerVariant}/>}>{trigger}</DialogTrigger>}<DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-md"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader><StatusForm action={action} onPendingChange={setPending} onSuccess={()=>{setLocal(false);onOpenChange?.(false);onSuccess?.();}} className="grid gap-4"><div className="grid gap-4">{children}</div><div className="mt-2 flex justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" onClick={()=>setOpen(false)}>Отмена</Button><SubmitButton pendingLabel="Сохранение…">{submitLabel}</SubmitButton></div></StatusForm></DialogContent></Dialog>;
}
