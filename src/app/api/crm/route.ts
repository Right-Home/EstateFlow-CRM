import {MetaError, verifyNumber, checkTemplate, payload, version as graphVersion} from "@/lib/whatsapp/meta";
import {templateName,preview} from "@/lib/whatsapp/template";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { currentTenant, openSession, closeSession, ApiError, throttle } from "@/lib/crm-auth";
import { hashPassword, verifyPassword, tokenHash, inventoryState, canChangeDeal, confirmationText } from "@/lib/crm-core";
import { signupSchema, loginSchema, propertySchema, customerSchema, dealSchema, whatsappSchema } from "@/lib/crm-input";
import { encryptWhatsAppToken, decryptWhatsAppToken } from "@/lib/whatsapp/token-crypto";
import { matchPropertyToCustomer } from "@/lib/matching";
import { preparePhotos, photoSelect } from "@/lib/property-photos";
import { SHARE_TTL_MS } from "@/lib/photo-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const accountSelect = { id:true, label:true, phoneNumber:true, mode:true, isActive:true, templateName:true, templateLanguage:true } as const;
const response = (data: unknown, status=200) => NextResponse.json(data, { status, headers: { "Cache-Control":"no-store" } });
function failure(error: unknown) {
  if (error instanceof ApiError) return response({ error: error.message }, error.status);
  if (error instanceof z.ZodError) return response({ error: "راجع الحقول المطلوبة: " + error.issues.map(i => i.path.join(".") + " " + i.message).join("؛ ") }, 400);
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return response({ error:"البيانات مكررة (البريد أو الكود أو رقم واتساب)" }, 409);
    if (error.code === "P2003") return response({ error:"لا يمكن حذف سجل مرتبط بصفقة أو رسالة" }, 409);
    if (error.code === "P2034") return response({ error:"حدث تعديل متزامن. حاول مرة أخرى." }, 409);
  }
  console.error("CRM request failed", error instanceof Error ? error.name : "UnknownError");
  return response({ error:"تعذر تنفيذ العملية. تأكد من اتصال قاعدة البيانات وإعدادات الاستضافة." }, 500);
}
function assertSameOrigin(req: NextRequest) {
  // JSON-only endpoint and same-origin browser requests protect cookie-authenticated mutations.
  if (!req.headers.get("content-type")?.startsWith("application/json")) throw new ApiError(415,"الطلب غير مدعوم");
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) throw new ApiError(403,"مصدر الطلب غير مسموح");
  if (req.headers.get("sec-fetch-site") === "cross-site") throw new ApiError(403,"مصدر الطلب غير مسموح");
}
export async function GET() {
  try {
    const tenant = await currentTenant();
    const where = { organizationId: tenant.organizationId };
    const [properties,customers,deals,accounts,messages,team,websiteLeads,links] = await Promise.all([
      prisma.property.findMany({where,orderBy:{createdAt:"desc"},include:{photos:{select:photoSelect,orderBy:{position:"asc"}}}}),
      prisma.customer.findMany({where,orderBy:{createdAt:"desc"}}),
      prisma.transaction.findMany({where,orderBy:{createdAt:"desc"}}),
      prisma.whatsAppAccount.findMany({where,select:accountSelect,orderBy:{createdAt:"desc"}}),
      prisma.messageLog.findMany({where:{whatsappAccount:{organizationId:tenant.organizationId}},select:{id:true,recipientPhone:true,status:true,createdAt:true,whatsappAccount:{select:{label:true}}},orderBy:{createdAt:"desc"},take:50}),
      ["OWNER","ADMIN"].includes(tenant.role)?prisma.membership.findMany({where,select:{id:true,role:true,isActive:true,user:{select:{name:true,email:true}}}}):Promise.resolve([]),
      prisma.websiteLead.findMany({where,orderBy:[{createdAt:"desc"}],take:500}),
      prisma.customerPropertyLink.findMany({where,orderBy:{updatedAt:"desc"}}),
    ]);
    const staff=await prisma.membership.findMany({where:{...where,isActive:true},select:{userId:true,user:{select:{name:true}}}});
    return response({ staff,tenant,properties,customers,deals,accounts,messages,team,websiteLeads,links });
  } catch(e) { if(e instanceof MetaError)return response({error:e.message},400);return failure(e); }
}
const requestSchema = z.object({ action:z.string(), id:z.string().max(100).optional(), data:z.unknown().optional() });
const serial = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable };
const requireId = (id?: string) => { if (!id) throw new ApiError(400,"السجل مطلوب"); return id; };
export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    if(Number(req.headers.get("content-length")||0)>4_000_000)throw new ApiError(413,"حجم الطلب كبير جداً");
    const {action,id,data} = requestSchema.parse(await req.json());
    if (action === "signup" || action === "login") {
      const input = action === "signup" ? signupSchema.parse(data) : loginSchema.parse(data);
      // On Vercel use its forwarded client address; an email limit applies regardless of IP.
      const ip = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
      await throttle(action + ":ip:" + ip, 40);
      await throttle(action + ":email:" + input.email, 8);
      if (action === "signup") {
        const info = signupSchema.parse(data);
        const setupKey=process.env.RIGHT_HOME_SETUP_KEY;
        if (!setupKey || setupKey.length<32 || !timingSafeEqual(Buffer.from(tokenHash(setupKey)),Buffer.from(tokenHash(info.setupKey)))) throw new ApiError(403,"مفتاح التأسيس غير صحيح أو غير مهيأ");
        if(await prisma.organization.findUnique({where:{slug:"right-home"}})) throw new ApiError(409,"تم تأسيس Right Home بالفعل. سجّل الدخول.");
        const passwordHash = hashPassword(info.password);
        const created = await prisma.$transaction(async tx => {
          const user = await tx.user.create({ data:{name:info.name,email:info.email,passwordHash} });
          const org = await tx.organization.create({ data:{name:"Right Home",slug:"right-home",status:"ACTIVE"} });
          await tx.membership.create({ data:{userId:user.id,organizationId:org.id,role:"OWNER"} });
          return { userId:user.id,organizationId:org.id };
        });
        await openSession(created.userId,created.organizationId);
      } else {
        const user = await prisma.user.findUnique({where:{email:input.email},include:{memberships:{where:{isActive:true,organization:{slug:"right-home",status:{in:["ACTIVE","TRIAL"]}}},orderBy:{createdAt:"asc"},take:1}}});
        // A fixed dummy hash keeps the work similar for unknown accounts.
        const dummy = "0".repeat(32) + ":" + "0".repeat(128);
        const valid = verifyPassword(input.password,user?.passwordHash || dummy);
        if (!user || !valid || !user.memberships[0]) throw new ApiError(401,"البريد الإلكتروني أو كلمة المرور غير صحيحة");
        await openSession(user.id,user.memberships[0].organizationId);
      }
      return response({ok:true});
    }
    if (action === "logout") { await closeSession(); return response({ok:true}); }
    const tenant = await currentTenant();
    const organizationId = tenant.organizationId;
    const scope = { organizationId, id:requireId(id || (action.endsWith(".create") || ["send","password.change"].includes(action) ? "new" : undefined)) };
    const admin = () => { if (!["OWNER","ADMIN"].includes(tenant.role)) throw new ApiError(403,"هذه العملية للمدير فقط"); };
    switch(action) {
      case "team.create": {
        admin();
        const input=z.object({name:z.string().trim().min(2).max(120),email:z.string().trim().email().max(254).transform(v=>v.toLowerCase()),password:z.string().min(12).max(128),role:z.enum(["MANAGER","AGENT"])}).parse(data);
        await prisma.$transaction(async tx=>{
          const user=await tx.user.create({data:{name:input.name,email:input.email,passwordHash:hashPassword(input.password)}});
          await tx.membership.create({data:{organizationId,userId:user.id,role:input.role}});
        });
        break;
      }
      case "team.toggle": {
        admin(); const member=await prisma.membership.findFirst({where:scope});
        if(!member || member.role==="OWNER" || member.userId===tenant.userId) throw new ApiError(403,"لا يمكن تعطيل المالك أو الحساب الحالي");
        await prisma.membership.update({where:{id:member.id,organizationId},data:{isActive:!member.isActive}});
        if(member.isActive) await prisma.session.deleteMany({where:{userId:member.userId}});
        break;
      }
      case "password.change": {
        const input=z.object({oldPassword:z.string().min(12).max(128),password:z.string().min(12).max(128)}).parse(data);
        await throttle("password:"+tenant.userId,8);
        const user=await prisma.user.findUnique({where:{id:tenant.userId}});
        if(!user || !verifyPassword(input.oldPassword,user.passwordHash)) throw new ApiError(401,"كلمة المرور الحالية غير صحيحة");
        await prisma.$transaction([prisma.user.update({where:{id:user.id},data:{passwordHash:hashPassword(input.password)}}),prisma.session.deleteMany({where:{userId:user.id}})]);
        await openSession(user.id,organizationId); break;
      }
      case "property.create":
      case "property.edit": {
        const input=propertySchema.parse(data);
        const canPublish=["OWNER","ADMIN"].includes(tenant.role);
        if(!canPublish&&(input.published===true||input.publicDescription!==undefined))throw new ApiError(403,"نشر العقار خاص بالإدارة");
        const photos=await preparePhotos((data as {photos?:unknown}).photos);
        await prisma.$transaction(async tx=>{
          if(action.endsWith(".create")) {
            if (!["AVAILABLE","INACTIVE"].includes(input.status)) throw new ApiError(400,"أضف صفقة لتغيير حالة الحجز أو البيع");
            if(photos?.some(photo=>"id" in photo))throw new ApiError(400,"لا يمكن إرفاق صور من سجل آخر");
            await tx.property.create({data:{...input,published:canPublish&&input.published===true,organizationId,ownerId:tenant.userId,currency:"EGP",
              photos:{create:photos?.flatMap((photo,position)=>"id" in photo?[]:[{...photo,position}])??[]}}});
          } else {
            const old=await tx.property.findFirst({where:scope});
            if(!old) throw new ApiError(404,"العقار غير موجود");
            if(!input.reference)input.reference=old.reference;
            const hasDeal=await tx.transaction.count({where:{organizationId,propertyId:old.id,status:{not:"CANCELLED"}}});
            if(hasDeal && (old.status!==input.status || old.transactionType!==input.transactionType)) throw new ApiError(409,"لا يمكن تغيير نوع أو حالة عقار مرتبط بصفقة؛ عدّل الصفقة");
            if(!hasDeal && !["AVAILABLE","INACTIVE"].includes(input.status)) throw new ApiError(400,"أضف صفقة لتغيير حالة الحجز أو البيع");
            if(photos) {
              const existing=await tx.propertyPhoto.findMany({where:{propertyId:old.id},select:{id:true}});
              const keep=photos.flatMap(photo=>"id" in photo?[photo.id]:[]);
              if(keep.some(photoId=>!existing.some(p=>p.id===photoId)))throw new ApiError(400,"صورة لا تنتمي إلى العقار");
              await tx.propertyPhoto.deleteMany({where:{propertyId:old.id,id:{notIn:keep}}});
              for(const [position,photo] of photos.entries()) {
                if("id" in photo)await tx.propertyPhoto.update({where:{id:photo.id},data:{position}});
                else await tx.propertyPhoto.create({data:{...photo,propertyId:old.id,position}});
              }
            }
            // Any edit invalidates previously authorized external galleries.
            await tx.propertyShare.deleteMany({where:{propertyId:old.id}});
            await tx.property.update({where:{id:old.id,organizationId},data:{...input,...(!canPublish?{published:false}:{})}});
          }
        },serial);
        break;
      }
      case "property.delete": {
        admin(); const result=await prisma.property.deleteMany({where:scope}); if (!result.count) throw new ApiError(404,"العقار غير موجود"); break;
      }
      case "lead.approve":
      case "lead.dismiss": {
        if(!["OWNER","ADMIN","MANAGER"].includes(tenant.role))throw new ApiError(403,"مراجعة طلبات الموقع متاحة للإدارة والمشرفين فقط");
        await prisma.$transaction(async tx=>{
          const lead=await tx.websiteLead.findFirst({where:scope});
          if(!lead||lead.status!=="NEW")throw new ApiError(409,"الطلب غير موجود أو تمت مراجعته بالفعل");
          if(action==="lead.dismiss"){await tx.websiteLead.update({where:{id:lead.id},data:{status:"DISMISSED"}});return;}
          if(lead.kind==="SELLER"){await tx.websiteLead.update({where:{id:lead.id},data:{status:"REVIEWED"}});return;}
          const matching=await tx.customer.findMany({where:{organizationId,phone:lead.phone},take:2,select:{id:true}});
          if(matching.length>1)throw new ApiError(409,"يوجد أكثر من عميل بهذا الهاتف. راجع السجلات المكررة أولاً.");
          const customer=matching[0]??await tx.customer.create({data:{organizationId,ownerId:tenant.userId,name:lead.name,phone:lead.phone,email:lead.email,
            preferredCity:lead.city,preferredDistrict:lead.district,preferredType:lead.preferredType,transactionType:lead.transactionType,budgetMax:lead.budgetMax,bedroomsMin:lead.bedroomsMin,areaMin:lead.areaMin,notes:lead.message,whatsappConsent:lead.whatsappConsent},select:{id:true}});
          if(lead.propertyId)await tx.customerPropertyLink.upsert({where:{organizationId_customerId_propertyId:{organizationId,customerId:customer.id,propertyId:lead.propertyId}},create:{organizationId,customerId:customer.id,propertyId:lead.propertyId,source:"WEBSITE",stage:"INTERESTED"},update:{}});
          await tx.websiteLead.update({where:{id:lead.id},data:{status:"APPROVED",customerId:customer.id}});
        },serial);break;
      }
      case "link.create": {
        const input=z.object({customerId:z.string().max(100),propertyId:z.string().max(100)}).parse(data);
        await prisma.$transaction(async tx=>{
          const [customer,property]=await Promise.all([tx.customer.findFirst({where:{organizationId,id:input.customerId},select:{id:true}}),tx.property.findFirst({where:{organizationId,id:input.propertyId,status:"AVAILABLE"},select:{id:true}})]);
          if(!customer||!property)throw new ApiError(404,"العميل أو العقار غير متاح");
          await tx.customerPropertyLink.upsert({where:{organizationId_customerId_propertyId:{organizationId,...input}},create:{organizationId,...input},update:{}});
        },serial);break;
      }
      case "link.edit": {
        const input=z.object({stage:z.enum(["INTERESTED","VIEWING","NEGOTIATION","DECLINED"])}).parse(data);
        const result=await prisma.customerPropertyLink.updateMany({where:scope,data:input});
        if(!result.count)throw new ApiError(404,"الربط غير موجود");break;
      }
      case "link.delete": {
        const result=await prisma.customerPropertyLink.deleteMany({where:scope});
        if(!result.count)throw new ApiError(404,"الربط غير موجود");break;
      }
      case "share.create": {
        const input=z.object({customerId:z.string().min(1).max(100),confirmed:z.literal(true)}).parse(data);
        await throttle("share:"+organizationId,80);
        const token=randomBytes(32).toString("hex");
        const expiresAt=new Date(Date.now()+SHARE_TTL_MS);
        await prisma.$transaction(async tx=>{
          const [property,customer]=await Promise.all([
            tx.property.findFirst({where:{...scope,status:"AVAILABLE"},select:{id:true,_count:{select:{photos:true}}}}),
            tx.customer.findFirst({where:{organizationId,id:input.customerId},select:{id:true,whatsappConsent:true}}),
          ]);
          if(!property || !property._count.photos)throw new ApiError(400,"يجب اختيار عقار متاح يحتوي على صور");
          if(!customer?.whatsappConsent)throw new ApiError(400,"سجّل موافقة العميل على واتساب أولاً");
          await tx.propertyShare.deleteMany({where:{property:{organizationId},OR:[{expiresAt:{lt:new Date()}},{propertyId:property.id,customerId:customer.id}]}});
          await tx.propertyShare.create({data:{tokenHash:tokenHash(token),expiresAt,propertyId:property.id,customerId:customer.id}});
        },serial);
        return response({ok:true,token,expiresAt});
      }
      case "share.revoke": {
        const property=await prisma.property.findFirst({where:scope,select:{id:true}});
        if(!property)throw new ApiError(404,"العقار غير موجود");
        await prisma.propertyShare.deleteMany({where:{propertyId:property.id}});
        break;
      }
      case "customer.follow": {
        const f=z.object({ownerId:z.string().max(100).nullable().optional(),stage:z.enum(["NEW","FOLLOW","VIEWING","OFFER","CONTRACT","WON","CLOSED"]).optional(),due:z.string().datetime().nullable().optional(),note:z.string().trim().max(500).optional(),contact:z.boolean().optional()}).parse(data);
        await prisma.$transaction(async tx=>{
          const c=await tx.customer.findFirst({where:scope});
          if(!c)throw new ApiError(404,"العميل غير موجود");
          const manager=["OWNER","ADMIN","MANAGER"].includes(tenant.role);
          if(!manager&&(f.ownerId!==undefined||c.ownerId!==tenant.userId))throw new ApiError(403,"المتابعة للمسؤول أو الإدارة فقط");
          if(f.ownerId!==undefined&&f.ownerId!==null&&!await tx.membership.findFirst({where:{organizationId,userId:f.ownerId,isActive:true}}))throw new ApiError(400,"الموظف غير متاح");
          const stage=f.stage??c.stage;
          const nextContact=["WON","CLOSED"].includes(stage)?null:f.due===undefined?c.nextContact:f.due?new Date(f.due):null;
          const event={by:tenant.userId,at:new Date().toISOString(),note:f.note||"",stage,due:nextContact?.toISOString()??null,contact:!!f.contact,owner:f.ownerId===undefined?c.ownerId:f.ownerId};
          await tx.customer.update({where:{id:c.id},data:{stage,nextContact,ownerId:f.ownerId,history:[event,...(Array.isArray(c.history)?c.history:[])] as Prisma.InputJsonArray}});
        },serial);break;
      }
      case "offer.create": {
        const f=z.object({customerId:z.string(),ids:z.array(z.string()).min(1).max(6)}).parse(data);
        const expiresAt=new Date(Date.now()+SHARE_TTL_MS);
        await throttle("share:"+organizationId,80);
        const offers=await prisma.$transaction(async tx=>{
          const customer=await tx.customer.findFirst({where:{organizationId,id:f.customerId,whatsappConsent:true}});
          if(!customer)throw new ApiError(400,"موافقة واتساب مطلوبة");
          const units=await tx.property.findMany({where:{organizationId,id:{in:f.ids},status:"AVAILABLE"},select:{id:true,title:true,reference:true,price:true,city:true,district:true,areaSqm:true,transactionType:true,bedrooms:true}});
          if(units.length!==f.ids.length)throw new ApiError(409,"راجع الوحدات المتاحة والمكررة");
          const result=[];
          for(const id of f.ids){
            const token=randomBytes(32).toString("hex");
            await tx.propertyShare.create({data:{tokenHash:tokenHash(token),propertyId:id,customerId:customer.id,expiresAt}});
            result.push({...units.find(p=>p.id===id)!,token});
          }
          return {name:customer.name,phone:customer.phone,units:result};
        },serial);
        return response(offers);
      }
      case "customer.create":
      case "customer.edit": {
        const input=customerSchema.parse(data);
        if(action.endsWith(".create")) await prisma.customer.create({data:{...input,organizationId,ownerId:tenant.userId}});
        else await prisma.$transaction(async tx=>{
          const result=await tx.customer.updateMany({where:scope,data:input});
          if(!result.count)throw new ApiError(404,"العميل غير موجود");
          await tx.propertyShare.deleteMany({where:{customerId:scope.id}});
        },serial);
        break;
      }
      case "customer.delete": {
        admin(); const result=await prisma.customer.deleteMany({where:scope}); if(!result.count) throw new ApiError(404,"العميل غير موجود"); break;
      }
      case "deal.create":
      case "deal.edit": {
        const input=dealSchema.parse(data);
        await prisma.$transaction(async tx=>{
          const [property,customer,old]=await Promise.all([
            tx.property.findFirst({where:{organizationId,id:input.propertyId}}),
            tx.customer.findFirst({where:{organizationId,id:input.customerId}}),
            action.endsWith(".edit") ? tx.transaction.findFirst({where:scope}) : Promise.resolve(null),
          ]);
          if(!property || !customer || (action.endsWith(".edit") && !old)) throw new ApiError(404,"العقار أو العميل أو الصفقة غير موجودة");
          if(old && (old.propertyId!==input.propertyId || old.customerId!==input.customerId || !canChangeDeal(old.status,input.status))) throw new ApiError(409,"لا يمكن تغيير أطراف الصفقة أو التراجع عن صفقة نهائية");
          if(!old && input.status==="CANCELLED") throw new ApiError(400,"لا يمكن إضافة صفقة ملغاة");
          const locked=await tx.transaction.findFirst({where:{organizationId,propertyId:property.id,status:{in:["RESERVED","COMPLETED"]},...(old?{id:{not:old.id}}:{})}});
          if(input.status!=="CANCELLED" && (locked || (!["AVAILABLE","RESERVED"].includes(property.status) && old?.status!=="COMPLETED") || (property.status==="RESERVED" && old?.status!=="RESERVED"))) throw new ApiError(409,"العقار غير متاح أو محجوز لصفقة أخرى");
          if(old?.status==="COMPLETED" && (Number(old.amount)!==input.amount || old.status!==input.status)) throw new ApiError(409,"لا يمكن تعديل مبلغ صفقة مكتملة");
          const values={...input,type:property.transactionType,currency:"EGP"};
          if(old) await tx.transaction.update({where:{id:old.id,organizationId},data:values});
          else await tx.transaction.create({data:{...values,organizationId,agentId:tenant.userId}});
          const next=inventoryState(property.transactionType,input.status);
          if(next) {
            await tx.property.update({where:{id:property.id,organizationId},data:{status:next}});
            await tx.propertyShare.deleteMany({where:{propertyId:property.id}});
          }
          else if(old?.status==="RESERVED" && input.status==="CANCELLED") await tx.property.update({where:{id:property.id,organizationId},data:{status:"AVAILABLE"}});
        },serial);
        break;
      }
      case "account.create": {
        admin();
        const input=whatsappSchema.parse(data);
        const cloud=input.mode==="CLOUD";
        if(cloud && !process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY) throw new ApiError(503,"يجب إعداد مفتاح تشفير واتساب في الاستضافة أولاً");
        if(cloud){
          await throttle("meta:"+organizationId,30);
          if(Buffer.from(process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY!,"base64").length!==32)throw new ApiError(503,"راجع مفتاح تشفير واتساب في الاستضافة");
          await verifyNumber(input,input.accessToken);
        }
        await prisma.whatsAppAccount.create({data:{organizationId,label:input.label,phoneNumber:input.phoneNumber,mode:input.mode,
          phoneNumberId:cloud?input.phoneNumberId:"manual:"+input.phoneNumber,businessAccountId:cloud?input.businessAccountId:"",
          accessTokenEnc:cloud?encryptWhatsAppToken(input.accessToken):"",templateName:cloud?input.templateName:null,templateLanguage:input.templateLanguage}});
        break;
      }
      case "account.check":
      case "account.submit": {
        admin();
        await throttle("meta:"+organizationId,30);
        const a=await prisma.whatsAppAccount.findFirst({where:{...scope,mode:"CLOUD"}});
        if(!a?.templateName)throw new ApiError(404,"رقم Meta غير موجود");
        if(action==="account.submit")z.object({confirmed:z.literal(true)}).parse(data);
        const token=decryptWhatsAppToken(a.accessTokenEnc);
        const config={...a,templateName:a.templateName};
        await verifyNumber(config,token);
        return response({ok:true,message:await checkTemplate(config,token,action==="account.submit")});
      }
      case "account.toggle": {
        admin(); const account=await prisma.whatsAppAccount.findFirst({where:scope}); if(!account) throw new ApiError(404,"الحساب غير موجود");
        await prisma.whatsAppAccount.update({where:{id:account.id,organizationId},data:{isActive:!account.isActive}}); break;
      }
      case "account.delete": {
        admin(); const result=await prisma.whatsAppAccount.deleteMany({where:scope}); if(!result.count) throw new ApiError(404,"الحساب غير موجود"); break;
      }
      case "send": {
        const input=z.object({customerId:z.string(),propertyId:z.string(),accountId:z.string(),confirmed:z.literal(true)}).parse(data);
        const [customer,property,account]=await Promise.all([
          prisma.customer.findFirst({where:{organizationId,id:input.customerId}}),
          prisma.property.findFirst({where:{organizationId,id:input.propertyId}}),
          prisma.whatsAppAccount.findFirst({where:{organizationId,id:input.accountId,isActive:true,mode:"CLOUD"}}),
        ]);
        if(!customer || !property || !account) throw new ApiError(404,"العميل أو العقار أو رقم الإرسال غير متاح");
        if(!customer.whatsappConsent) throw new ApiError(400,"يجب تسجيل موافقة العميل على رسائل واتساب");
        const result=matchPropertyToCustomer({...customer,budgetMin:customer.budgetMin===null?null:Number(customer.budgetMin),budgetMax:customer.budgetMax===null?null:Number(customer.budgetMax),areaMin:customer.areaMin===null?null:Number(customer.areaMin)},{...property,price:Number(property.price),areaSqm:property.areaSqm===null?null:Number(property.areaSqm)});
        if(!result.matched) throw new ApiError(409,"لم يعد العقار مطابقاً للطلب أو متاحاً");
        await throttle("send:"+organizationId,50);
        const version=graphVersion();
        if(!version || !/^v\d+\.\d+$/.test(version) || !/^\d+$/.test(account.phoneNumberId) || !account.templateName) throw new ApiError(503,"أكمل إعدادات Meta والقالب المعتمد");
        const token=decryptWhatsAppToken(account.accessTokenEnc);
        const config={...account,templateName:account.templateName};
        await checkTemplate(config,token);
        const amount=Number(property.price).toLocaleString("en-EG",{maximumFractionDigits:2});
        const values=[customer.name,property.title+" — "+property.city,amount+" EGP"];
        const message=account.templateName===templateName?preview(values):confirmationText(customer.name,property.title,property.city,amount);
        const log=await prisma.messageLog.create({data:{whatsappAccountId:account.id,recipientPhone:customer.phone,messageType:"MATCH_TEMPLATE",content:message,status:"QUEUED"}});
        let providerId:string|undefined;
        try {
          const result=await fetch(`https://graph.facebook.com/${version}/${account.phoneNumberId}/messages`,{
            method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},
            body:JSON.stringify(payload(config,customer.phone,values)),
            signal:AbortSignal.timeout(12000),
          });
          const body=await result.json();
          if(!result.ok || typeof body.messages?.[0]?.id!=="string") {
            await prisma.messageLog.update({where:{id:log.id},data:{status:"FAILED",error:"Provider rejected request"}});
            throw new ApiError(502,"رفض Meta الرسالة؛ تحقق من الرقم والقالب والصلاحيات");
          }
          providerId=body.messages[0].id;
        } catch(e) {
          if(e instanceof ApiError) throw e;
          await prisma.messageLog.update({where:{id:log.id},data:{status:"UNKNOWN",error:"Provider response not confirmed"}});
          throw new ApiError(502,"تعذر تأكيد حالة الإرسال. تحقق من Meta قبل إعادة المحاولة.");
        }
        await prisma.messageLog.update({where:{id:log.id},data:{status:"ACCEPTED",providerMessageId:providerId}});
        break;
      }
      default: throw new ApiError(400,"عملية غير معروفة");
    }
    return response({ok:true});
  } catch(e) { if(e instanceof MetaError)return response({error:e.message},400);return failure(e); }
}
