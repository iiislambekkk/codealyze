'use client';
import {useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {useFormStatus} from 'react-dom';
import {Loader2} from 'lucide-react';
import {toast} from '@/components/ui/toast';
export function StatusForm({action,children,className,onSuccess,onPendingChange,successMessage='Изменения сохранены'}:{action:(form:FormData)=>Promise<unknown>;children:React.ReactNode;className?:string;onSuccess?:()=>void;onPendingChange?:(pending:boolean)=>void;successMessage?:string}){
 const [pending,setPending]=useState(false);const busy=useRef(false);
 return <form className={className} aria-busy={pending} action={async data=>{if(busy.current)return;busy.current=true;setPending(true);onPendingChange?.(true);try{const result=await action(data);if(result&&typeof result==='object'){const state=result as {error?:string;message?:string;errors?:Record<string,string>};const error=state.error||state.message||Object.values(state.errors??{}).join('. ');if(error){toast.add({title:error,type:'error'});return;}}onSuccess?.();toast.add({title:successMessage,type:'success'});}catch{toast.add({title:'Не удалось выполнить действие',description:'Проверьте данные и соединение, затем повторите попытку.',type:'error'});}finally{busy.current=false;setPending(false);onPendingChange?.(false);}}}><fieldset disabled={pending} className="contents">{children}</fieldset>{pending&&<span role="status" className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-4 animate-spin"/>Сохранение…</span>}</form>;
}

export function SubmitButton({children,pendingLabel='Сохранение…',variant='default'}:{children:React.ReactNode;pendingLabel?:string;variant?:'default'|'outline'|'destructive'}){const {pending}=useFormStatus();return <Button type="submit" variant={variant} disabled={pending}>{pending?<><Loader2 className="size-4 animate-spin"/>{pendingLabel}</>:children}</Button>;}
