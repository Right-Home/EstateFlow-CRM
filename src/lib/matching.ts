export type MatchProperty = {
  id:string;status:"AVAILABLE"|"RESERVED"|"SOLD"|"RENTED"|"INACTIVE";
  transactionType:"SALE"|"RENT";type:string;price:number;city:string;
  district?:string|null;bedrooms?:number|null;bathrooms?:number|null;areaSqm?:number|string|null;
};
export type MatchCustomer = {
  transactionType?:"SALE"|"RENT"|null;preferredType?:string|null;preferredCity?:string|null;preferredDistrict?:string|null;
  budgetMin?:number|null;budgetMax?:number|null;bedroomsMin?:number|null;bathroomsMin?:number|null;areaMin?:number|string|null;
};
export function normalizeLocation(value:string|null|undefined) {
  const s=(value||"").normalize("NFKC").trim().toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[^\p{L}\p{N}]+/gu," ").trim();
  const aliases:Record<string,string>={"new cairo":"القاهره الجديده","cairo":"القاهره","giza":"الجيزه","sheikh zayed":"الشيخ زايد","6 october":"6 اكتوبر","6th of october":"6 اكتوبر","north coast":"الساحل الشمالي","new capital":"العاصمه الاداريه","new administrative capital":"العاصمه الاداريه"};
  return aliases[s]||s;
}
export function matchPropertyToCustomer(c:MatchCustomer,p:MatchProperty):{matched:boolean;score:number;reasons:string[]} {
  const reject=(reason:string)=>({matched:false,score:0,reasons:[reason]});
  if(p.status!=="AVAILABLE")return reject("العقار غير متاح");
  const criteria=[c.transactionType,c.preferredType,c.preferredCity,c.preferredDistrict,c.budgetMin,c.budgetMax,c.bedroomsMin,c.bathroomsMin,c.areaMin].some(v=>v!==null&&v!==undefined&&v!=="");
  if(!criteria)return reject("لم تُحدد احتياجات العميل");
  const reasons:string[]=[];let score=45;
  if(c.transactionType){if(c.transactionType!==p.transactionType)return reject("نوع العملية مختلف");score+=10;reasons.push("نوع العملية مطابق");}
  if(c.preferredType){if(c.preferredType!==p.type)return reject("نوع العقار مختلف");score+=10;reasons.push("نوع العقار مطابق");}
  if(c.preferredCity){const city=normalizeLocation(c.preferredCity);if(city!==normalizeLocation(p.city)&&city!==normalizeLocation(p.district))return reject("الموقع مختلف");score+=10;reasons.push("المدينة أو المنطقة مطابقة");}
  if(c.preferredDistrict){if(normalizeLocation(c.preferredDistrict)!==normalizeLocation(p.district))return reject("الحي مختلف");score+=5;reasons.push("الحي مطابق");}
  if(c.budgetMin!=null&&p.price<c.budgetMin)return reject("أقل من الحد الأدنى للميزانية");
  if(c.budgetMax!=null&&p.price>c.budgetMax)return reject("أعلى من الحد الأقصى للميزانية");
  if(c.budgetMin!=null||c.budgetMax!=null){score+=12;reasons.push("داخل الميزانية");
    // Favor greater headroom when a maximum is specified, without ever violating the minimum.
    if(c.budgetMax!=null&&c.budgetMax>0){const lower=c.budgetMin??0;const range=c.budgetMax-lower;score+=range>0?Math.round(8*Math.max(0,Math.min(1,(c.budgetMax-p.price)/range))):8;}
  }
  if(c.bedroomsMin!=null){if((p.bedrooms??0)<c.bedroomsMin)return reject("غرف النوم أقل من المطلوب");score+=5;reasons.push("غرف النوم مناسبة");}
  if(c.bathroomsMin!=null){if((p.bathrooms??0)<c.bathroomsMin)return reject("الحمامات أقل من المطلوب");score+=4;reasons.push("عدد الحمامات مناسب");}
  if(c.areaMin!=null){if(p.areaSqm==null||Number(p.areaSqm)<Number(c.areaMin))return reject("المساحة أقل من المطلوب أو غير معروفة");score+=5;reasons.push("المساحة مناسبة");}
  return {matched:true,score:Math.min(100,score),reasons};
}
