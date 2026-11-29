import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";
import { AttemptWorkspace } from "@/components/attempt-workspace";

export default function Page({ params }: { params: Promise<{ id: string; attemptId: string }> }) {
  return <Suspense fallback={<div className="h-[calc(100dvh-7rem)] animate-pulse rounded-xl border bg-muted/40" role="status" aria-label="Загрузка попытки" />}><AttemptPage params={params} /></Suspense>;
}

async function AttemptPage({ params }: { params: Promise<{ id: string; attemptId: string }> }) {
  const { user } = await requireRole("STUDENT");
  const { id, attemptId } = await params;
  const assignment = await prisma.assignment.findFirst({ where: { id, published: true, archivedAt: null, classroom: { archivedAt: null, members: { some: { studentId: user.id, archivedAt: null } } } }, select: { publishedVersionId: true, title: true } });
  if (!assignment) notFound();
  const attempt = await prisma.submission.findFirst({ where: { id: attemptId, assignmentId: id, studentId: user.id }, select: { id: true, code: true, createdAt: true, status: true, score: true, results: true, feedback: true, aiStatus: true, kind: true } });
  if (!attempt) notFound();
  const version = assignment.publishedVersionId ? await prisma.assignmentVersion.findFirst({ where: { id: assignment.publishedVersionId, assignmentId: id }, select: { title: true } }) : null;
  return <AttemptWorkspace assignmentId={id} title={version?.title ?? assignment.title} attempt={{ ...attempt, createdAt: attempt.createdAt.toISOString(), mode: attempt.kind === "PRACTICE" ? "run" : "submit" }} />;
}
