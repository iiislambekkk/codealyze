"use server";

import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-session";

export async function createClass(form: FormData) {
  const { user } = await requireRole("TEACHER");
  const name = z.string().trim().min(1).max(100).parse(form.get("name"));
  const classroom = await prisma.classroom.create({ data: { name, teacherId: user.id } });
  redirect(`/teacher/classes/${classroom.id}`);
}

export async function createStudent(form: FormData) {
  const { user } = await requireRole("TEACHER");
  const data = z.object({ classroomId: z.string(), name: z.string().trim().min(1).max(100), email: z.email().max(254).transform(v => v.toLowerCase()), password: z.string().min(12).max(128) }).parse(Object.fromEntries(form));
  await prisma.classroom.findFirstOrThrow({ where: { id: data.classroomId, teacherId: user.id } });
  const password = await hashPassword(data.password);
  const id = randomUUID();
  await prisma.user.create({ data: { id, name: data.name, email: data.email, role: "STUDENT", accounts: { create: { id: randomUUID(), accountId: id, providerId: "credential", password } }, memberships: { create: { classroomId: data.classroomId } } } });
  revalidatePath(`/teacher/classes/${data.classroomId}`);
}

export async function saveAssignment(form: FormData) {
  const { user } = await requireRole("TEACHER");
  const data = z.object({ classroomId: z.string(), title: z.string().trim().min(1).max(200), description: z.string().trim().min(1).max(20000), starterCode: z.string().max(20000), tests: z.string().max(100000), dueAt: z.string() }).parse(Object.fromEntries(form));
  await prisma.classroom.findFirstOrThrow({ where: { id: data.classroomId, teacherId: user.id } });
  const tests = z.array(z.object({ input: z.string().max(5000), expected: z.string().max(5000), hidden: z.boolean().default(false) })).min(1).max(10).parse(JSON.parse(data.tests));
  if (!tests.some(t => !t.hidden)) throw new Error("Добавьте хотя бы один открытый тест");
  const dueAt = data.dueAt ? z.coerce.date().parse(data.dueAt) : null;
  const assignmentData = { title: data.title, description: data.description, starterCode: data.starterCode, dueAt, tests: { create: tests.map((t, position) => ({ ...t, position })) } };
  const existingId = form.get("id");
  const assignment = existingId ? await prisma.$transaction(async tx => {
    const current = await tx.assignment.findFirstOrThrow({ where: { id: z.string().parse(existingId), classroomId: data.classroomId, classroom: { teacherId: user.id } } });
    if (current.published) throw new Error("Сначала снимите задание с публикации");
    await tx.testCase.deleteMany({ where: { assignmentId: current.id } });
    return tx.assignment.update({ where: { id: current.id, published: false }, data: assignmentData });
  }) : await prisma.assignment.create({ data: { classroomId: data.classroomId, ...assignmentData } });
  revalidatePath(`/teacher/assignments/${assignment.id}`);
  redirect(`/teacher/assignments/${assignment.id}`);
}

export async function togglePublication(form: FormData) {
  const { user } = await requireRole("TEACHER");
  const id = z.string().parse(form.get("id"));
  const assignment = await prisma.assignment.findFirstOrThrow({ where: { id, classroom: { teacherId: user.id } } });
  await prisma.assignment.update({ where: { id }, data: { published: !assignment.published } });
  revalidatePath(`/teacher/assignments/${id}`);
}
