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
  await prisma.user.create({ data: { id, name: data.name, email: data.email, role: "STUDENT", mustChangePassword: true, accounts: { create: { id: randomUUID(), accountId: id, providerId: "credential", password } }, memberships: { create: { classroomId: data.classroomId } } } });
  revalidatePath(`/teacher/classes/${data.classroomId}`);
}

