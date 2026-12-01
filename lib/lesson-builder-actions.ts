"use server";
import {z} from 'zod';
import {prisma} from '@/lib/prisma';
import {requireRole} from '@/lib/auth-session';
import {lessonBlocksSchema} from '@/lib/lesson-blocks';
import {revalidatePath} from 'next/cache';
export async function saveLesson(input:unknown):Promise<{error?:string;revision?:number}>{
 const {user}=await requireRole('TEACHER');
 const parsed=z.object({id:z.string(),title:z.string().trim().min(1,'Введите название урока').max(200),revision:z.number().int().nonnegative(),blocks:lessonBlocksSchema}).safeParse(input);
 if(!parsed.success)return {error:parsed.error.issues[0].message};
 const d=parsed.data;
 if(JSON.stringify(d.blocks).length>500000)return {error:'Урок слишком большой. Разделите его на несколько уроков.'};
 const result=await prisma.learningLesson.updateMany({where:{id:d.id,revision:d.revision,module:{teacherId:user.id}},data:{title:d.title,blocks:d.blocks,theory:'',revision:{increment:1}}});
 if(!result.count)return {error:'Урок изменён в другой вкладке или недоступен. Скопируйте изменения и обновите страницу.'};
 revalidatePath('/teacher/library');revalidatePath('/teacher/library/programs/[id]','page');revalidatePath(`/teacher/library/lessons/${d.id}`);
 return {revision:d.revision+1};
}
