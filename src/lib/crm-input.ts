import { z } from "zod";
import { phoneDigits } from "./crm-core";
const text = (max = 160) => z.string().trim().min(1).max(max);
const opt = (max = 160) => z.string().trim().max(max).transform(v => v || null).default("");
const money = z.number().finite().positive().max(999999999999.99);
const optionalMoney = money.nullable().default(null);
const count = z.number().int().min(0).max(100).nullable().default(null);
const phone = z.string().max(40).transform((v, ctx) => {
  const value = phoneDigits(v);
  if (!value) { ctx.addIssue({ code: "custom", message: "رقم هاتف غير صحيح" }); return z.NEVER; }
  return value;
});
export const propertyTypes = ["APARTMENT","VILLA","DUPLEX","TOWNHOUSE","COMMERCIAL","LAND","OTHER"] as const;
export const dealTypes = ["SALE","RENT"] as const;
export const dealStatuses = ["LEAD","NEGOTIATION","RESERVED","COMPLETED","CANCELLED"] as const;
export const loginSchema = z.object({ email: z.string().trim().email().max(254).transform(v=>v.toLowerCase()), password: z.string().min(12).max(128) });
export const signupSchema = loginSchema.extend({ name: text(120), setupKey: z.string().min(32).max(256) });
export const propertySchema = z.object({
landlord:z.string().trim().max(250).nullish(),landlordPhone:z.string().trim().max(250).nullish(),alternatePhone:z.string().trim().max(250).nullish(),privateAddress:z.string().trim().max(250).nullish(),mapAddress:z.string().trim().max(250).nullish(),floor:z.string().trim().max(250).nullish(),finishing:z.string().trim().max(250).nullish(),view:z.string().trim().max(250).nullish(),
  areaPoint:z.string().trim().max(48).nullish().refine(v=>!v||(/^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(v)&&Math.abs(Number(v.split(",")[0]))<=85&&Math.abs(Number(v.split(",")[1]))<=180),"اكتب خط العرض ثم الطول مفصولين بفاصلة"),
  reference:z.string().trim().max(40).default(""), title: text(), type: z.enum(propertyTypes), transactionType: z.enum(dealTypes),
  price: money, city: text(100), district: opt(100), description: opt(5000),
  bedrooms: count, bathrooms: count, areaSqm: z.number().positive().max(99999999).nullable().default(null),
  status: z.enum(["AVAILABLE","RESERVED","SOLD","RENTED","INACTIVE"]).default("AVAILABLE"),
  published: z.boolean().optional(),
  publicDescription: z.string().trim().max(4000).nullable().optional().transform(v=>v===undefined?undefined:v||null),
});
export const customerSchema = z.object({
  name: text(120), phone, email: z.union([z.literal(""), z.string().email().max(254)]).default("").transform(v=>v || null),
  notes: opt(5000), budgetMin: optionalMoney, budgetMax: optionalMoney, preferredCity: opt(100),
  preferredType: z.enum(propertyTypes).nullable().default(null), transactionType: z.enum(dealTypes).nullable().default(null),
  bedroomsMin: count, bathroomsMin: count, areaMin: z.number().positive().max(99999999).nullable().default(null),
  preferredDistrict: z.string().trim().max(100).nullable().optional().transform(v=>v||null), whatsappConsent: z.boolean().default(false),
}).refine(v=>v.budgetMin === null || v.budgetMax === null || v.budgetMin <= v.budgetMax, { message:"الحد الأدنى للميزانية أكبر من الحد الأقصى" });
export const dealSchema = z.object({ customerId: text(80), propertyId: text(80), status: z.enum(dealStatuses), amount: money, notes: opt(5000) });
export const whatsappSchema = z.object({
  label: text(100), phoneNumber: phone, mode: z.enum(["MANUAL", "CLOUD"]),
  phoneNumberId: z.string().trim().max(40).default(""), businessAccountId: z.string().trim().max(40).default(""),
  accessToken: z.string().trim().max(4096).default(""), templateName: z.string().trim().max(200).default(""), templateLanguage: z.string().trim().max(15).default("ar"),
}).refine(v=>v.mode==="MANUAL" || (/^\d+$/.test(v.phoneNumberId) && /^\d+$/.test(v.businessAccountId) && /^[a-z0-9_]+$/.test(v.templateName) && /^[a-z]{2,3}(_[A-Z]{2})?$/.test(v.templateLanguage) && v.accessToken.length>0), {message:"أكمل بيانات حساب Meta والقالب المعتمد"});

export const websiteLeadSchema = z.object({
  kind:z.enum(["BUYER","SELLER"]),
  propertyId:z.string().min(1).max(100).nullable().optional().default(null),
  name:text(120),phone,email:z.union([z.literal(""),z.string().email().max(254)]).default("").transform(v=>v||null),
  city:opt(100),district:opt(100),transactionType:z.enum(dealTypes).nullable().default(null),
  preferredType:z.enum(propertyTypes).nullable().default(null),budgetMax:optionalMoney,
  bedroomsMin:count,areaMin:z.number().positive().max(99999999).nullable().default(null),
  message:opt(2000),whatsappConsent:z.boolean().default(false),privacyConsent:z.literal(true),
  website:z.string().max(100).default(""),
}).refine(v=>!v.website,{message:"طلب غير صالح"}).refine(v=>v.kind==="BUYER"||!v.propertyId,{message:"طلب إعلان لا يرتبط بعقار منشور"});
