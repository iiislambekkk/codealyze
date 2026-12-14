"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";
import { rubricCriteria, validRubric } from "@/lib/rubric";

type RubricState = { error?: string; success?: string; revision?: number };
const input = z.object({
  id: z.string().min(1),
  versionId: z.string().min(1),
  expectedRevision: z.coerce.number().int().nonnegative(),
  rubric: z.string().max(4000),
});

export async function savePublishedRubric(_state: RubricState, form: FormData): Promise<RubricState> {
  const { user } = await requireRole("TEACHER");
  const parsed = input.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Проверьте критерии и обновите страницу" };
  const { id, versionId, expectedRevision } = parsed.data;
  const lines = rubricCriteria(parsed.data.rubric);
  if (!validRubric(lines)) return { error: "Укажите до шести разных критериев, до 300 символов каждый" };
  const rubric = lines.join("\n");

  const result = await prisma.$transaction(async tx => {
    await tx.$executeRaw`UPDATE "user" SET "id" = "id" WHERE 0`;
    const assignment = await tx.assignment.findFirst({
      where: { id, published: true, publishedVersionId: versionId, archivedAt: null, classroom: { teacherId: user.id, archivedAt: null } },
      select: { draftRevision: true, rubric: true },
    });
    if (!assignment || assignment.draftRevision !== expectedRevision) return { error: "Версия или черновик изменились. Обновите страницу." };
    const version = await tx.assignmentVersion.findFirst({ where: { id: versionId, assignmentId: id }, select: { rubric: true } });
    if (!version) return { error: "Опубликованная версия недоступна" };
    if (version.rubric === rubric) return { success: "Критерии сохранены", revision: expectedRevision };

    await tx.assignmentVersion.update({ where: { id: versionId }, data: { rubric } });
    await tx.assignment.update({
      where: { id },
      data: {
        draftRevision: { increment: 1 },
        ...(assignment.rubric === null || assignment.rubric === version.rubric ? { rubric } : {}),
      },
    });
    await tx.submission.updateMany({
      where: { assignmentId: id, versionId },
      data: { aiStatus: "PENDING", aiAttempts: 0, aiStartedAt: null, aiPromptVersion: null, aiModel: null, feedback: null },
    });
    return { success: "Рубрика обновлена. Для существующих попыток можно запросить новый разбор.", revision: expectedRevision + 1 };
  });

  if (result.success) {
    revalidatePath(`/teacher/assignments/${id}`);
    revalidatePath("/teacher/gradebook/[assignmentId]/[studentId]", "page");
    revalidatePath("/student/assignments/[id]", "page");
    revalidatePath("/student/assignments/[id]/attempts/[attemptId]", "page");
  }
  return result;
}
