/* eslint-disable @next/next/no-img-element -- Private, already resized images must bypass the public image optimization cache. */
import type { Metadata } from "next";
import { getSharedProperty } from "@/lib/property-share";
import { PLATFORM_ADMIN_PHONE, PLATFORM_ADMIN_WHATSAPP_URL } from "@/lib/platform-contact";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"عرض عقاري | Right Home",description:"معرض صور العقار من Right Home",robots:{index:false,follow:false},referrer:"no-referrer"};
const types:Record<string,string>={APARTMENT:"شقة",VILLA:"فيلا",DUPLEX:"دوبلكس",TOWNHOUSE:"تاون هاوس",COMMERCIAL:"تجاري",LAND:"أرض",OTHER:"أخرى"};
export default async function SharedProperty({params}:{params:Promise<{token:string}>}) {
  const {token}=await params;
  const share=await getSharedProperty(token);
  const p=share?.property;
  return <main className="public-gallery" dir="rtl"><header className="public-brand"><span className="brand-mark">RH</span><strong>RIGHT HOME</strong></header>{!p?<section className="public-info"><h1>انتهت صلاحية العرض</h1><p>يرجى التواصل مع Right Home للحصول على عرض جديد.</p><a className="primary public-cta" href={PLATFORM_ADMIN_WHATSAPP_URL} rel="noreferrer">تواصل معنا</a></section>:<>
    <section className="public-info"><span className="tag">{p.reference} · {types[p.type]} · {p.transactionType==="SALE"?"بيع":"إيجار"}</span><h1>{p.title}</h1><p>{p.city}{p.district?" · "+p.district:""}</p><strong className="record-price">{Number(p.price).toLocaleString("ar-EG")} ج.م</strong><div className="details">{p.areaSqm&&<span>{Number(p.areaSqm)} م²</span>}{p.bedrooms!==null&&<span>{p.bedrooms} غرف</span>}{p.bathrooms!==null&&<span>{p.bathrooms} حمام</span>}</div></section>
    <section className="public-photos" aria-label="صور العقار">{p.photos.map((photo,i)=><figure key={photo.id}><img src={"/api/share/"+token+"/"+photo.id} alt={"صورة العقار "+(i+1)} loading={i===0?"eager":"lazy"}/></figure>)}</section><a className="primary public-cta" href={PLATFORM_ADMIN_WHATSAPP_URL} rel="noreferrer">استفسر عن العقار · {PLATFORM_ADMIN_PHONE}</a><p className="muted-text">هذا العرض صالح حتى {share.expiresAt.toLocaleDateString("ar-EG",{timeZone:"Africa/Cairo"})} ما دام العقار متاحاً.</p></>}</main>
}
