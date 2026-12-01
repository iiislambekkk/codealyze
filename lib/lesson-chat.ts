import {z} from 'zod';
import {lessonBlocksSchema} from '@/lib/lesson-blocks';
export const lessonChatSchema=z.array(z.object({id:z.string().max(100),request:z.string().max(4000),title:z.string().max(200),message:z.string().max(4000),blocks:lessonBlocksSchema,selected:z.array(z.string().max(100)).max(60),status:z.enum(['proposed','added','rejected','revising','discussion','error']),expanded:z.boolean()})).max(100);
export type LessonChatTurn=z.infer<typeof lessonChatSchema>[number];
