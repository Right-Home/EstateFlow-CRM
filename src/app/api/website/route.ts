import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError, throttle } from "@/lib/crm-auth";
import { websiteLeadSchema,propertyTypes,dealTypes } from "@/lib/crm-input";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
const publicScope={published:true,status:"AVAILABLE",organization:{slug:"right-home",status:{in:["ACTIVE","TRIAL"]}}} satisfies Prisma.PropertyWhereInput;
const publicSelect={mapAddress:true,floor:true,finishing:true,view:true,id:true,reference:true,title:true,type:true,transactionType:true,price:true,city:true,district:true,publicDescription:true,bedrooms:true,bathrooms:true,areaSqm:true,photos:{select:{id:true},orderBy:{position:"asc"}}} satisfies Prisma.PropertySelect;
export async function GET(req:NextRequest){
 try {
  const p=req.nextUrl.searchParams;
  const q=(p.get("q")||"").trim().slice(0,100);
  const type=z.enum(propertyTypes).safeParse(p.get("type"));const operation=z.enum(dealTypes).safeParse(p.get("operation"));
  const max=Number(p.get("max")||0),beds=Number(p.get("beds")||0);
  const page=Math.max(1,Math.min(100,Math.floor(Number(p.get("page"))||1)));
  const where:Prisma.PropertyWhereInput={...publicScope,...(type.success?{type:type.data}:{}),...(operation.success?{transactionType:operation.data}:{}),...(max>0&&Number.isFinite(max)?{price:{lte:max}}:{}),...(Number.isInteger(beds)&&beds>0?{bedrooms:{gte:beds}}:{}),...(q?{OR:[{city:{contains:q,mode:"insensitive"}},{district:{contains:q,mode:"insensitive"}},{title:{contains:q,mode:"insensitive"}},{reference:{contains:q,mode:"insensitive"}}]}:{})};
  const areas=await prisma.property.groupBy({by:["city","district"],where:{...where,type:"APARTMENT"},_count:{_all:true},_min:{price:true},_max:{areaPoint:true}});
  if(p.has("areaCity")){where.city=p.get("areaCity")!;where.district=p.get("areaDistrict")||null;where.type="APARTMENT";}
  const sort=p.get("sort");
  const orderBy:Prisma.PropertyOrderByWithRelationInput[]=[sort==="priceAsc"?{price:"asc"}:sort==="priceDesc"?{price:"desc"}:sort==="areaDesc"?{areaSqm:{sort:"desc",nulls:"last"}}:{createdAt:"desc"},{id:"asc"}];
  const [list,total]=await Promise.all([prisma.property.findMany({where,select:publicSelect,orderBy,skip:(page-1)*24,take:24}),prisma.property.count({where})]);
  return json({areas,properties:list.map(p=>({...p,photos:p.photos.map(photo=>"/api/website/photo/"+photo.id)})),total,page,pageSize:24});
 }catch{return json({error:"تعذر تحميل العقارات الآن. حاول مرة أخرى."},503);}
}
export async function POST(req:NextRequest){
 try{
  if(!req.headers.get("content-type")?.startsWith("application/json")||Number(req.headers.get("content-length")||0)>15000)throw new ApiError(400,"طلب غير صحيح");
  const origin=req.headers.get("origin");if(req.headers.get("sec-fetch-site")==="cross-site"||(origin&&new URL(origin).host!==req.headers.get("host")))throw new ApiError(403,"مصدر الطلب غير مسموح");
  const ip=req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()||req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"unknown";
  await throttle("website:ip:"+ip,40);
  const input=websiteLeadSchema.parse(await req.json());
  await throttle("website:phone:"+input.phone,5);
  await prisma.$transaction(async tx=>{
   const org=await tx.organization.findFirst({where:{slug:"right-home",status:{in:["ACTIVE","TRIAL"]}},select:{id:true}});
   if(!org)throw new ApiError(503,"التواصل غير متاح الآن");
   const property=input.propertyId?await tx.property.findFirst({where:{...publicScope,organizationId:org.id,id:input.propertyId},select:{id:true,type:true,city:true,district:true,transactionType:true}}):null;
   if(input.propertyId&&!property)throw new ApiError(409,"لم يعد العقار متاحاً على الموقع");
   const {privacyConsent,website,...data}=input;void privacyConsent;void website;
   await tx.websiteLead.create({data:{...data,organizationId:org.id,
    ...(property?{transactionType:property.transactionType,preferredType:property.type,city:property.city,district:property.district}:{}),
   }});
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  return json({ok:true},201);
 }catch(e){
  if(e instanceof ApiError)return json({error:e.message},e.status);
  if(e instanceof z.ZodError)return json({error:"راجع البيانات المطلوبة والموافقة على الخصوصية ورقم الهاتف."},400);
  return json({error:"تعذر تسجيل الطلب. حاول مرة أخرى."},503);
 }
}
