import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { r2 } from "@/lib/r2";
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response(null, { status: 401 });
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const type = request.headers.get("content-type") ?? "";
  if (!["image/png", "image/jpeg", "image/webp"].includes(type)) return new Response(null, { status: 415 });
  const buffer = Buffer.from(await request.arrayBuffer());
  if (buffer.length > 2_000_000 || buffer.length < 12) return new Response(null, { status: 413 });
  const magic = type === "image/png" ? buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : type === "image/jpeg" ? buffer[0] === 255 && buffer[1] === 216 : buffer.toString("ascii",0,4) === "RIFF" && buffer.toString("ascii",8,12) === "WEBP";
  if (!magic) return new Response(null, { status: 415 });
  const { client, bucket } = r2();
  const key = `avatars/${session.user.id}/${randomUUID()}`;
  await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: buffer, ContentType: type }));
  await prisma.user.update({ where: { id: session.user.id }, data: { avatarKey: key, image: "/api/profile/avatar" } });
  return Response.json({ ok: true });
}
export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response(null, { status: 401 });
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { avatarKey: true } });
  if (!user?.avatarKey) return new Response(null, { status: 404 });
  const { client, bucket } = r2();
  const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: user.avatarKey }));
  return new Response(Buffer.from(await object.Body?.transformToByteArray() ?? []), { headers: { "Content-Type": object.ContentType ?? "image/jpeg", "Cache-Control": "private, no-store" } });
}
