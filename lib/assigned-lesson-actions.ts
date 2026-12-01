'use server';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {revalidatePath} from 'next/cache';
import {prisma} from '@/lib/prisma';
import {requireRole} from '@/lib/auth-session';
import {lessonBlocksSchema} from '@/lib/lesson-blocks';

export async function saveAssignedLesson(input:unknown):Promise<{error?:string;revision?:number}>{
 const {user}=await requireRole('TEACHER');
 const p=z.object({id:z.string(),title:z.string().trim().min(1).max(200),blocks:lessonBlocksSchema,revision:z.number()}).safeParse(input);
 if(!p.success)return {error:'Проверьте название и содержимое блоков'};
 const d=p.data;
 if(JSON.stringify(d.blocks).length>500000)return {error:'Разделите материал на несколько уроков'};
 const l=await prisma.classroomLesson.findFirst({where:{id:d.id,openedAt:null,classroom:{teacherId:user.id,archivedAt:null}}});
 if(!l)return {error:'Редактирование доступно только до открытия урока'};
 const revision=(title:string,blocks:unknown)=>parseInt(createHash('sha256').update(JSON.stringify({title,blocks})).digest('hex').slice(0,12),16);
 if(revision(l.title,l.blocks)!==d.revision)return {error:'Урок изменён в другой вкладке. Обновите страницу.'};
 const blocks=d.blocks.map(b=>{if(b.type==='code'){const {assignmentId: _id,...rest}=b;void _id;return rest;}return b;});
 const changed=await prisma.classroomLesson.updateMany({where:{id:l.id,openedAt:null,title:l.title,blocks:{equals:l.blocks!},classroom:{teacherId:user.id,archivedAt:null}},data:{title:d.title,blocks,theory:''}});
 if(!changed.count)return {error:'Урок уже открыт или изменён в другой вкладке'};
 revalidatePath('/teacher/classes/[id]','page');revalidatePath('/teacher/lessons/[id]','page');
 return {revision:revision(d.title,blocks)};
}
