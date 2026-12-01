'use client';

import {useState} from 'react';
import {Trash2} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {AlertDialog,AlertDialogTrigger,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogCancel} from '@/components/ui/alert-dialog';
import {StatusForm,SubmitButton} from '@/components/status-form';
import {deleteLibraryLesson,deleteLibraryModule} from '@/lib/learning-actions';

export function DeleteLibraryItem({id,title,kind}:{id:string;title:string;kind:'lesson'|'module'}){
 const [open,setOpen]=useState(false);
 return <AlertDialog open={open} onOpenChange={setOpen}>
  <AlertDialogTrigger render={<Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground hover:text-destructive" aria-label={`Удалить ${title}`}/>}><Trash2 className="size-4"/></AlertDialogTrigger>
  <AlertDialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md! p-6">
   <AlertDialogHeader>
    <span className="mb-3 flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive"><Trash2 className="size-5"/></span>
    <AlertDialogTitle className="text-lg font-semibold">Удалить {kind==='lesson'?'урок':'модуль'}?</AlertDialogTitle>
    <AlertDialogDescription className="mt-2 break-words leading-6">«{title}» будет удалён из библиотеки{kind==='module'?' вместе со всеми уроками и исключён из шаблонов программ':''}. Действие нельзя отменить. Материалы, уже назначенные классам, и результаты сохранятся.</AlertDialogDescription>
   </AlertDialogHeader>
   <StatusForm action={kind==='lesson'?deleteLibraryLesson:deleteLibraryModule} onSuccess={()=>setOpen(false)} successMessage="Удалено из библиотеки" className="mt-2 flex flex-wrap justify-end gap-3">
    <input type="hidden" name="id" value={id}/>
    <AlertDialogCancel type="button">Отмена</AlertDialogCancel>
    <SubmitButton variant="destructive" pendingLabel="Удаление…">Удалить</SubmitButton>
   </StatusForm>
  </AlertDialogContent>
 </AlertDialog>;
}
