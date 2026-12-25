import { prisma } from "@/lib/prisma";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(_req:Request,{params}:{params:Promise<{id:string}>}){
 try{
  const {id}=await params;
  const photo=await prisma.propertyPhoto.findFirst({where:{id,property:{published:true,status:"AVAILABLE",organization:{slug:"right-home",status:{in:["ACTIVE","TRIAL"]}}}},select:{bytes:true}});
  if(!photo)return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  return new Response(new Uint8Array(photo.bytes),{headers:{"Content-Type":"image/jpeg","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 }catch{return new Response(null,{status:503,headers:{"Cache-Control":"no-store"}});}
}
