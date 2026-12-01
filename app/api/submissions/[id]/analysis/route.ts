import {readBlocks} from "@/lib/lesson-blocks";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { feedback, PROMPT_VERSION } from "@/lib/ai-feedback";

export const maxDuration = 20;
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Недопустимый источник" }, { status: 403 });
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "STUDENT") return Response.json({ error: "Нет доступа" }, { status: 403 });
  const s = await prisma.submission.findFirst({ where: { id: (await params).id, studentId: session.user.id }, include: { version: true, assignment: {select: {classroomId:true,description:true}} } });
  if (!s) return Response.json({ error: "????Нет доступа???" }, { status: 404 });
  if (s.status !== "GRADED" && s.status !== "PRACTICE") return Response.json({ error: "Дождитесь завершения проверки" }, { status: 409 });
  if (s.aiStatus === "READY") return Response.json({ aiStatus: "READY", feedback: s.feedback });
  if (s.aiStatus === "PROCESSING" && s.aiStartedAt && s.aiStartedAt > new Date(Date.now() - 30000)) return Response.json({ aiStatus: "PROCESSING" }, { status: 202 });
  if (s.aiAttempts >= 2) return Response.json({ aiStatus: "UNAVAILABLE", error: "??Нет доступа? ????Нет доступа?" }, { status: 429 });
  if (!process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL) return Response.json({ aiStatus: "UNAVAILABLE", error: "ИИ не настроен на сервере" }, { status: 503 });
  const claimed = await prisma.submission.updateMany({ where: { id: s.id, aiStatus: s.aiStatus, aiAttempts: { lt: 2 } }, data: { aiStatus: "PROCESSING", aiStartedAt: new Date(), aiAttempts: { increment: 1 }, aiPromptVersion: PROMPT_VERSION, aiModel: process.env.OPENAI_MODEL } });
  if (!claimed.count) {
    const current = await prisma.submission.findUnique({ where: { id: s.id }, select: { aiStatus: true, feedback: true, aiAttempts: true } });
    if (current?.aiStatus === "READY") return Response.json({ aiStatus: "READY", feedback: current.feedback });
    if (current?.aiStatus === "PROCESSING") return Response.json({ aiStatus: "PROCESSING" }, { status: 202 });
    if (current && current.aiAttempts >= 2) return Response.json({ aiStatus: "UNAVAILABLE", error: "AI-анализ недоступен после двух попыток" }, { status: 429 });
    return Response.json({ aiStatus: "UNAVAILABLE", error: "Состояние анализа изменилось. Повторите запрос." }, { status: 503 });
  }
  const publicResults = Array.isArray(s.results) ? s.results.map((item) => { const r = item as Record<string, unknown>; return r.hidden ? { hidden: true, passed: r.passed === true } : { hidden: false, passed: r.passed === true, kind: r.kind, input: r.input, expected: r.expected, stdout: r.stdout, stderr: r.stderr }; }) : [];
  try {
    const [lessons,previous]=await Promise.all([
      prisma.classroomLesson.findMany({where:{classroomId:s.assignment.classroomId,openedAt:{not:null}},select:{title:true,blocks:true}}),
      prisma.submission.findFirst({where:{assignmentId:s.assignmentId,studentId:s.studentId,kind:"SUBMISSION",status:"GRADED",createdAt:{lt:s.createdAt},origin:{not:"REEVALUATION"}},orderBy:{createdAt:"desc"},select:{code:true,score:true}})
    ]);
    const lesson=lessons.find(l=>readBlocks(l.blocks).some(b=>b.type==='code'&&b.assignmentId===s.assignmentId));
    const task=lesson?readBlocks(lesson.blocks).find(b=>b.type==='code'&&b.assignmentId===s.assignmentId):undefined;
    const context={lessonTitle:lesson?.title,criteria:task?.type==='code'?task.criteria:undefined,previousAttempt:previous?{code:previous.code.slice(0,8000),score:previous.score}:undefined};
    const result = await feedback(s.version?.description ?? s.assignment.description, s.code, s.score, publicResults,context);
    const serialized = JSON.stringify(result);
    await prisma.submission.update({ where: { id: s.id }, data: { feedback: serialized, aiStatus: "READY", aiStartedAt: null } });
    return Response.json({ aiStatus: "READY", feedback: serialized });
  } catch {
    await prisma.submission.updateMany({ where: { id: s.id, aiStatus: "PROCESSING" }, data: { aiStatus: "UNAVAILABLE", aiStartedAt: null } });
    return Response.json({ aiStatus: "UNAVAILABLE", error: "AI-???Нет доступа???. ????????? ??????." }, { status: 503 });
  }
}
