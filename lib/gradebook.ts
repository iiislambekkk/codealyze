import { prisma } from "@/lib/prisma";

export function gradeState<T extends {status: string; score: number | null; createdAt: Date; version?: {number:number}|null; origin?: string; sourceSubmissionId?: string|null}>(attempts: T[], overrideScore?: number | null, overrideVersion?: number | null) {
  const comparable = attempts.filter(a => a.origin !== "REEVALUATION" && (a.origin !== "RECHECK" || !!a.version));
  const gradedAttempts = comparable.filter(a => a.status === "GRADED" && a.score !== null);
  const versions = [...new Set(gradedAttempts.map(a => a.version?.number ?? 0))];
  const version = versions.length ? Math.max(...versions) : null;
  const graded = gradedAttempts.filter(a => (a.version?.number ?? 0) === version).sort((a,b) => (b.score! - a.score!) || a.createdAt.getTime()-b.createdAt.getTime());
  const latest = comparable.reduce<typeof attempts[number] | undefined>((v,a) => !v || a.createdAt > v.createdAt ? a : v, undefined);
  const state = !latest ? "Не начато" : latest.status === "ERROR" ? "Ошибка проверки" : latest.status === "QUEUED" ? "В очереди" : latest.status === "RUNNING" ? "Проверяется" : "Проверено";
  return {state, automatic: graded[0]?.score ?? null, score: overrideVersion === version ? overrideScore ?? graded[0]?.score ?? null : graded[0]?.score ?? null, best: graded[0], latest, version:version===0?null:version, mixedVersions:new Set(attempts.map(a=>a.version?.number ?? 0)).size>1};
}

export async function gradebookData(classroomId: string, studentIds: string[], assignmentIds: string[]) {
  if (!studentIds.length || !assignmentIds.length) return {attempts: [], entries: [], extensions: []};
  const [attempts, entries, extensions] = await Promise.all([
    prisma.submission.findMany({where:{studentId:{in:studentIds},assignmentId:{in:assignmentIds},kind:"SUBMISSION"},select:{id:true,studentId:true,assignmentId:true,status:true,score:true,createdAt:true,reviewedAt:true,origin:true,sourceSubmissionId:true,versionId:true,version:{select:{number:true}}},orderBy:[{createdAt:"asc"},{id:"asc"}]}),
    prisma.gradeEntry.findMany({where:{studentId:{in:studentIds},assignmentId:{in:assignmentIds}},select:{studentId:true,assignmentId:true,overrideScore:true,overrideVersion:true}}),
    prisma.deadlineExtension.findMany({where:{studentId:{in:studentIds},assignmentId:{in:assignmentIds}},select:{studentId:true,assignmentId:true,dueAt:true}})
  ]);
  return {attempts,entries,extensions};
}
