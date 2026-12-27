import {templateName,templateBody,templateFooter,examples} from "./template";
export type MetaAccount={phoneNumber:string;phoneNumberId:string;businessAccountId:string;templateName:string;templateLanguage:string};
export class MetaError extends Error {}
export function version(){
 const v=process.env.WHATSAPP_GRAPH_API_VERSION||"v27.0";
 if(!/^v\d+\.\d+$/.test(v))throw new MetaError("راجع إصدار Graph API في الاستضافة");
 return v;
}
async function graph(path:string,token:string,body?:object){
 try{
 const res=await fetch("https://graph.facebook.com/"+version()+"/"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 const result=await res.json();
 if(!res.ok||result.error)throw new MetaError("رفضت Meta الطلب. راجع صلاحيات الرمز ومعرّفات الحساب والقالب"+(Number.isInteger(result.error?.code)?" ("+result.error.code+")":""));
 return result;
 }catch(e){if(e instanceof MetaError)throw e;throw new MetaError("تعذر تأكيد نتيجة الطلب. راجع WhatsApp Manager قبل إعادة المحاولة.");}
}
export async function verifyNumber(a:MetaAccount,token:string){
 if(!/^\d+$/.test(a.businessAccountId)||!/^\d+$/.test(a.phoneNumberId))throw new MetaError("معرّف غير صالح");
 const r=await graph(a.businessAccountId+"/phone_numbers?fields=id,display_phone_number,code_verification_status&limit=100",token);
 const p=r.data?.find((x:{id:string})=>x.id===a.phoneNumberId);
 if(!p||p.display_phone_number?.replace(/\D/g,"")!==a.phoneNumber)throw new MetaError("رقم الهاتف لا يطابق Phone Number ID داخل حساب الأعمال المحدد");
 if(p.code_verification_status!=="VERIFIED")throw new MetaError("أكمل توثيق الرقم في WhatsApp Manager أولًا");
}
export async function checkTemplate(a:MetaAccount,token:string,submit=false){
 if(!/^\d+$/.test(a.businessAccountId))throw new MetaError("حساب أعمال غير صالح");
 const url=a.businessAccountId+"/message_templates";
 const result=await graph(url+"?fields=name,language,status,components&limit=100&name="+encodeURIComponent(a.templateName),token);
 if(!Array.isArray(result.data))throw new MetaError("تعذر قراءة القوالب");
 const t=result.data.find((x:MetaAccount&{name:string;language:string})=>x.name===a.templateName&&x.language===a.templateLanguage);
 if(t){
 if(t.status!=="APPROVED")throw new MetaError("حالة القالب لدى Meta: "+String(t.status));
 const parts=t.components as {type:string;text?:string;format?:string}[];
 const body=parts?.find(x=>x.type==="BODY")?.text||"";
 if(body.match(/\{\{.*?\}\}/g)?.join("")!=="{{1}}{{2}}{{3}}"||parts.some(x=>x.type==="HEADER"&&(x.format!=="TEXT"||x.text?.includes("{{"))||x.type==="BUTTONS"&&JSON.stringify(x).includes("{{")))throw new MetaError("القالب لا يتوافق مع متغيرات الاسم والوحدة والسعر");
 if(a.templateName===templateName&&body!==templateBody)throw new MetaError("نص القالب المعتمد مختلف عن المعاينة");
 return "الرقم موثّق والقالب معتمد ومتوافق";
 }
 if(!submit||a.templateName!==templateName||a.templateLanguage!=="ar")throw new MetaError("القالب غير موجود بهذه اللغة. قدّم القالب للمراجعة أولًا");
 const created=await graph(url,token,{name:templateName,language:"ar",category:"MARKETING",components:[{type:"BODY",text:templateBody,example:{body_text:[examples]}},{type:"FOOTER",text:templateFooter}]});
 if(!created.id)throw new MetaError("تعذر تأكيد إنشاء القالب");
 return "تم تقديم القالب إلى Meta · "+String(created.status||"PENDING");
}
export function payload(a:MetaAccount,to:string,values:string[]){
 return {messaging_product:"whatsapp",to,type:"template",template:{name:a.templateName,language:{code:a.templateLanguage},components:[{type:"body",parameters:values.map(text=>({type:"text",text:text.replace(/\s+/g," ").trim()}))}]}};
}
