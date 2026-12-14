import { prisma } from "@/lib/prisma";

export async function matchingStudentIds(classroomId: string, query: string) {
  const term = query.toLowerCase();
  const members = await prisma.membership.findMany({
    where: { classroomId },
    select: { studentId: true, student: { select: { name: true, email: true } } },
  });
  return members
    .filter(({ student }) => student.name.toLowerCase().includes(term) || student.email.toLowerCase().includes(term))
    .map(({ studentId }) => studentId);
}
