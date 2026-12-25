import { NextRequest } from "next/server";
import { currentTenant, ApiError } from "@/lib/crm-auth";
import { prisma } from "@/lib/prisma";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}) {
  try {
    const tenant=await currentTenant();
    const {id}=await params;
    const photo=await prisma.propertyPhoto.findFirst({where:{id,property:{organizationId:tenant.organizationId}},select:{bytes:true}});
    if(!photo)return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
    return new Response(new Uint8Array(photo.bytes),{headers:{"Content-Type":"image/jpeg","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Disposition":req.nextUrl.searchParams.has("download")?'attachment; filename="right-home-photo.jpg"':'inline'}});
  } catch(e) {
    return new Response(null,{status:e instanceof ApiError?e.status:500,headers:{"Cache-Control":"no-store"}});
  }
}
