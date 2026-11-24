import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { z } from "zod";
export async function POST(request:Request){const requestHeaders=await headers();const session=await auth.api.getSession({headers:requestHeaders});if(!session)return new Response(null,{status:401});if(request.headers.get("origin")!==new URL(request.url).origin)return new Response(null,{status:403});const parsed=z.object({currentPassword:z.string(),newPassword:z.string().min(12)}).safeParse(await request.json().catch(()=>null));if(!parsed.success)return Response.json({error:"????????? ??????"},{status:400});try{await auth.api.changePassword({headers:requestHeaders,body:{...parsed.data,revokeOtherSessions:true}});await prisma.user.update({where:{id:session.user.id},data:{mustChangePassword:false}});return Response.json({ok:true});}catch{return Response.json({error:"?? ??????? ??????? ??????"},{status:400});}}
