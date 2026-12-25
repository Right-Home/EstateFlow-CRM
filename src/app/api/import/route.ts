import { NextRequest,NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { currentTenant,ApiError } from "@/lib/crm-auth";
import { prisma } from "@/lib/prisma";
import { importTemplate,readImportWorkbook,MAX_FILE_BYTES } from "@/lib/excel-import";
import { checkImportRows,MAX_IMPORT_ROWS,type ImportKind,type RawImportRow } from "@/lib/import-data";
import { propertySchema,customerSchema } from "@/lib/crm-input";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const kindSchema=z.enum(["property","customer"]);
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
async function tenantForImport(){const t=await currentTenant();if(!["OWNER","ADMIN","MANAGER"].includes(t.role))throw new ApiError(403,"الاستيراد متاح للإدارة والمشرفين فقط");return t;}
function fail(e:unknown){if(e instanceof ApiError)return json({error:e.message},e.status);if(e instanceof Prisma.PrismaClientKnownRequestError)return json({error:"حدث تعارض في البيانات. أعد المعاينة والمحاولة."},409);if(e instanceof Prisma.PrismaClientInitializationError||e instanceof Prisma.PrismaClientUnknownRequestError||e instanceof Prisma.PrismaClientRustPanicError)return json({error:"تعذر الاتصال بقاعدة البيانات. حاول مرة أخرى."},503);return json({error:e instanceof Error&&/[\u0600-\u06ff]/.test(e.message)?e.message.slice(0,500):"تعذر قراءة الملف. استخدم النموذج الصحيح وتحقق من البيانات."},400);}
async function existingKeys(kind:ImportKind,organizationId:string,db:Prisma.TransactionClient){
 return kind==="property"?new Set((await db.property.findMany({where:{organizationId},select:{reference:true}})).map(p=>p.reference.trim().toUpperCase())):new Set((await db.customer.findMany({where:{organizationId},select:{phone:true}})).map(c=>c.phone));
}
export async function GET(req:NextRequest){
 try{await tenantForImport();const kind=kindSchema.parse(req.nextUrl.searchParams.get("kind"));return new Response(await importTemplate(kind),{headers:{"Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","Content-Disposition":'attachment; filename="Right-Home-'+kind+'-template.xlsx"',"Cache-Control":"no-store"}});}catch(e){return fail(e);}
}
export async function POST(req:NextRequest){
 try{
  const t=await tenantForImport();
  const origin=req.headers.get("origin");if(req.headers.get("sec-fetch-site")==="cross-site"||(origin&&new URL(origin).host!==req.headers.get("host"))||req.headers.get("x-crm-import")!=="1")throw new ApiError(403,"مصدر الطلب غير مسموح");
  if(Number(req.headers.get("content-length")||0)>3_000_000)throw new ApiError(413,"الملف أكبر من الحد المسموح");
  if(req.headers.get("content-type")?.startsWith("multipart/form-data")){
   const form=await req.formData();const kind=kindSchema.parse(form.get("kind"));const file=form.get("file");
   if(!file||typeof file==="string"||file.size>MAX_FILE_BYTES)throw new ApiError(400,"اختر ملف Excel حتى 2 ميجابايت");
   const rows=await readImportWorkbook(kind,Buffer.from(await file.arrayBuffer()),file.name);
   const checked=checkImportRows(kind,rows,await existingKeys(kind,t.organizationId,prisma));
   return json({rows:checked,raw:rows.map(row=>({row:row.row,cells:row.cells,parseError:row.parseError})),valid:checked.filter(r=>!r.error).length});
  }
  const input=z.object({kind:kindSchema,rows:z.array(z.object({row:z.number().int().min(2).max(501),cells:z.record(z.string(),z.unknown()),parseError:z.string().optional()})).min(1).max(MAX_IMPORT_ROWS)}).parse(await req.json());
  const result=await prisma.$transaction(async tx=>{
   const checked=checkImportRows(input.kind,input.rows as RawImportRow[],await existingKeys(input.kind,t.organizationId,tx));
   const valid=checked.filter(row=>row.input&&!row.error);
   if(input.kind==="property"&&valid.length)await tx.property.createMany({data:valid.map(row=>({...propertySchema.parse(row.input),organizationId:t.organizationId,ownerId:t.userId,published:false,publicDescription:null}))});
   if(input.kind==="customer"&&valid.length)await tx.customer.createMany({data:valid.map(row=>({...customerSchema.parse(row.input),organizationId:t.organizationId,ownerId:t.userId}))});
   return {imported:valid.length,skipped:checked.length-valid.length,rows:checked};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:15000});
  return json(result);
 }catch(e){return fail(e);}
}
