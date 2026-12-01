import { z } from 'zod';
const text=z.string().max(50000);
const base={id:z.string().min(1).max(100)};
export const lessonBlocksSchema=z.array(z.discriminatedUnion('type',[
 z.object({...base,type:z.literal('theory'),content:text}),
 z.object({...base,type:z.literal('question'),prompt:text,options:z.array(z.object({id:z.string().min(1).max(100),text:z.string().max(1000),correct:z.boolean()})).min(2).max(8),explanation:text}).refine(b=>b.options.some(o=>o.correct),'Отметьте хотя бы один правильный ответ'),
 z.object({...base,type:z.literal('code'),criteria:z.string().max(4000).optional(),required:z.boolean().default(true),passingScore:z.number().int().min(1).max(100).default(70),title:z.string().max(200),description:text,starterCode:z.string().max(20000),referenceCode:z.string().max(20000),tests:z.array(z.object({input:z.string().max(5000),expected:z.string().max(5000),hidden:z.boolean()})).min(1).max(30),assignmentId:z.string().optional()})
])).max(60).refine(blocks=>new Set(blocks.map(b=>b.id)).size===blocks.length,'Идентификаторы блоков должны быть уникальными');
export type LessonBlock=z.infer<typeof lessonBlocksSchema>[number];
export function readBlocks(value:unknown,theory=''):LessonBlock[]{const result=lessonBlocksSchema.safeParse(value);return result.success&&result.data.length?result.data:theory?[{id:'legacy-theory',type:'theory',content:theory}]:[];}
