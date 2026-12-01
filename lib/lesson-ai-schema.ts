import {z} from 'zod';
import {lessonBlocksSchema} from '@/lib/lesson-blocks';
export const lessonAiInput=z.object({lessonId:z.string().min(1).max(100),topic:z.string().trim().min(3,'Опишите тему подробнее').max(300),level:z.enum(['beginner','intermediate','advanced']),goal:z.string().trim().min(3,'Укажите цель урока').max(2000),minutes:z.number().int().min(10).max(120),kind:z.enum(['lesson','theory','question','code']),request:z.string().max(4000).default(''),context:z.string().max(100000).default(''),history:z.string().max(20000).default('')});
export type LessonAiInput=z.infer<typeof lessonAiInput>;
export function parseLessonDraft(value:unknown){
 const raw=z.object({title:z.string().trim().min(1).max(200),message:z.string().max(4000).optional(),blocks:z.array(z.record(z.string(),z.unknown())).max(12)}).parse(value);
 const blocks=lessonBlocksSchema.parse(raw.blocks.map((b,i)=>({...b,id:`ai-${i}`,assignmentId:undefined,...(b.type==='question'&&Array.isArray(b.options)?{options:b.options.map((o,j)=>({...o as object,id:`option-${j}`}))}:{})})));
 for(const b of blocks){
 if(b.type==='theory'&&!b.content.trim())throw Error('invalid_draft');
 if(b.type==='question'&&(!b.prompt.trim()||b.options.some(o=>!o.text.trim())||!b.explanation.trim()))throw Error('invalid_draft');
 if(b.type==='code'&&(!b.title.trim()||!b.description.trim()||b.description.length>20000||!b.referenceCode.trim()||!b.tests.some(t=>!t.hidden)))throw Error('invalid_draft');
 }
 if(!blocks.length&&!raw.message?.trim())throw Error('empty_response');return {title:raw.title,message:raw.message??'',blocks};
}
