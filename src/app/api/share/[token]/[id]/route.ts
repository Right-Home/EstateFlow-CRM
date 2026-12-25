import { tokenHash } from "@/lib/crm-core";
import { prisma } from "@/lib/prisma";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(_req:Request,{params}:{params:Promise<{token:string;id:string}>}) {
  const {token,id}=await params;
  const missing=()=>new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  if(!/^[a-f0-9]{64}$/.test(token))return missing();
  const photo=await prisma.propertyPhoto.findFirst({where:{id,property:{status:"AVAILABLE",organization:{slug:"right-home",status:{in:["ACTIVE","TRIAL"]}},shares:{some:{tokenHash:tokenHash(token),expiresAt:{gt:new Date()},customer:{whatsappConsent:true}}}}},select:{bytes:true}});
  if(!photo)return missing();
  return new Response(new Uint8Array(photo.bytes),{headers:{"Content-Type":"image/jpeg","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"}});
}
