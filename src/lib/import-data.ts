import {createHash} from "node:crypto";
import { z } from "zod";
import { propertySchema, customerSchema } from "./crm-input";
export const MAX_IMPORT_ROWS=500;
export type ImportKind="property"|"customer";
type Field={key:string;label:string;aliases:string[];required?:boolean;kind?:"number"|"enum"|"bool"|"phone";};
const f=(key:string,label:string,aliases:string[]=[],required=false,kind?:Field["kind"]):Field=>({key,label,aliases,required,kind});
export const fields:Record<ImportKind,Field[]>={
 property:[f("reference","كود العقار",["الكود","reference","code","property id"],false),f("title","اسم العقار",["العقار","عنوان العقار","title","name"],true),f("type","نوع العقار",["type","property type"],true,"enum"),f("transactionType","نوع العملية",["عملية","نوع الطلب","transaction type","sale rent"],true,"enum"),f("price","السعر",["السعر بالجنيه","price","amount"],true,"number"),f("city","المدينة",["city","location","الموقع"],true),f("district","الحي",["الحي / المشروع","المنطقة","المشروع","district","compound"],false),f("areaSqm","المساحة",["المساحة م²","area","area sqm","sqm"],false,"number"),f("bedrooms","غرف النوم",["الغرف","bedrooms","beds"],false,"number"),f("bathrooms","الحمامات",["الحمام","bathrooms","baths"],false,"number"),f("description","التفاصيل الداخلية",["تفاصيل العقار","description","notes","ملاحظات"],false),f("status","الحالة",["status"],false,"enum")],
 customer:[f("name","اسم العميل",["الاسم","name","customer name"],true),f("phone","الهاتف",["رقم الهاتف","الموبايل","الهاتف / واتساب","واتساب","phone","mobile","whatsapp"],true,"phone"),f("email","البريد الإلكتروني",["البريد","email","e-mail"]),f("transactionType","نوع الطلب",["نوع العملية","transaction type","sale rent"],false,"enum"),f("preferredType","نوع العقار",["preferred type","type"],false,"enum"),f("preferredCity","المدينة المطلوبة",["المدينة","city","preferred city"]),f("preferredDistrict","الحي المطلوب",["الحي","المنطقة","district","preferred district"]),f("budgetMin","أقل ميزانية",["الحد الأدنى للميزانية","budget min","min budget"],false,"number"),f("budgetMax","أقصى ميزانية",["الميزانية","الحد الأقصى للميزانية","budget","budget max","max budget"],false,"number"),f("bedroomsMin","أقل عدد غرف",["غرف النوم","bedrooms","bedrooms min"],false,"number"),f("bathroomsMin","أقل عدد حمامات",["الحمامات","bathrooms","bathrooms min"],false,"number"),f("areaMin","أقل مساحة",["المساحة","area min","area"],false,"number"),f("notes","ملاحظات",["notes"]),f("whatsappConsent","موافقة واتساب",["whatsapp consent","موافقة"],false,"bool")]
};
export const headerKey=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[^\p{L}\p{N}]/gu,"");
export function mapHeaders(kind:ImportKind,headers:string[]) {
 const result=headers.map(h=>fields[kind].find(field=>[field.key,field.label,...field.aliases].some(a=>headerKey(a)===headerKey(h)))?.key??"");
 const recognized=result.filter(Boolean);
 if(new Set(recognized).size!==recognized.length)throw Error("يوجد عنوان عمود مكرر؛ اترك عموداً واحداً لكل حقل");
 const missing=fields[kind].filter(f=>f.required&&!recognized.includes(f.key));
 if(missing.length)throw Error("الأعمدة المطلوبة غير موجودة: "+missing.map(f=>f.label).join("، "));
 return result;
}
const enumValues:Record<string,string[]>={APARTMENT:["شقة","شقق","apartment"],VILLA:["فيلا","فلل","villa"],DUPLEX:["دوبلكس","duplex"],TOWNHOUSE:["تاون هاوس","townhouse"],COMMERCIAL:["تجاري","مكتب","محل","عيادة","commercial","office","shop"],LAND:["أرض","اراضي","land"],OTHER:["أخرى","شاليه","other","chalet"],SALE:["بيع","للبيع","شراء","sale","buy"],RENT:["إيجار","للايجار","rent"],AVAILABLE:["متاح","available"],INACTIVE:["غير نشط","inactive"]};
const digits=(s:string)=>s.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776));
function convert(field:Field,raw:unknown):unknown {
 const value=digits(String(raw??"").trim());
 if(value===""){
  if(field.kind==="number")return null;
  if(field.kind==="bool")return false;
  if(field.kind==="enum")return field.key==="status"?"AVAILABLE":null;
  return "";
 }
 if(field.kind==="number"){
  const n=value.replace(/٬/g,",").replace(/٫/g,".");
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(n))throw Error(field.label+": رقم غير صحيح");
  return Number(n.replace(/,/g,""));
 }
 if(field.kind==="enum"){
  const match=Object.entries(enumValues).find(([key,aliases])=>[key,...aliases].some(a=>headerKey(a)===headerKey(value)));
  if(!match)throw Error(field.label+": قيمة غير معروفة ("+value.slice(0,35)+")");
  return match[0];
 }
 if(field.kind==="bool"){
  if(["yes","true","1","نعم","موافق"].some(a=>headerKey(a)===headerKey(value)))return true;
  if(["no","false","0","لا","غير موافق"].some(a=>headerKey(a)===headerKey(value)))return false;
  throw Error("موافقة واتساب: استخدم نعم أو لا");
 }
 if(field.kind==="phone"&&/^1[0125]\d{8}$/.test(value))return "0"+value;
 return value;
}
export type RawImportRow={row:number;cells:Record<string,unknown>;parseError?:string};
export type CheckedRow={row:number;label:string;key:string;input?:Record<string,unknown>;error?:string};
const recordSchema=z.record(z.string(),z.union([z.string().max(5000),z.number().finite(),z.boolean(),z.null()]));
export function checkImportRows(kind:ImportKind,rows:RawImportRow[],existing:Set<string>):CheckedRow[] {
 if(!rows.length||rows.length>MAX_IMPORT_ROWS)throw Error("الملف يجب أن يحتوي على 1 إلى 500 صف بيانات");
 const seen=new Set<string>();
 return rows.map(row=>{
  let label="",key="";
  try {
   if(row.parseError)throw Error(row.parseError);
   const cells=recordSchema.parse(row.cells);
   const input:Record<string,unknown>={};
   for(const field of fields[kind])input[field.key]=convert(field,cells[field.key]);
   label=String(input[kind==="property"?"title":"name"]||"");
   const result=kind==="property"?propertySchema.safeParse(input):customerSchema.safeParse(input);
   if(!result.success)throw Error(result.error.issues.map(i=>{
    const field=fields[kind].find(f=>f.key===i.path[0]);return (field?.label??"البيانات")+": "+i.message;
   }).join("؛ "));
   if(kind==="property"&&!["AVAILABLE","INACTIVE"].includes(String(input.status)))throw Error("حالة العقار المستورد يجب أن تكون متاح أو غير نشط");
   key=kind==="property"?String((result.data as z.infer<typeof propertySchema>).reference).trim().toUpperCase():(result.data as z.infer<typeof customerSchema>).phone;
   if(kind==="property"&&!key){
    key="U-"+createHash("sha256").update(JSON.stringify(result.data)).digest("hex").slice(0,14).toUpperCase();
    input.reference=key;
   }
   if(key&&(existing.has(key)||seen.has(key)))throw Error("مكرر بالفعل — لن يتم الكتابة فوق البيانات الحالية");
   seen.add(key);
   return {row:row.row,label,key,input};
  }catch(e){return {row:row.row,label,key,error:e instanceof Error?e.message:"صف غير صالح"};}
 });
}
