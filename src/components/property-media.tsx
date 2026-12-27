/* eslint-disable @next/next/no-img-element -- Private, already resized images must bypass the public image optimization cache. */
"use client";
import { useState, useRef } from "react";
import { MAX_PHOTOS, MAX_PHOTO_BYTES, MAX_PHOTO_DIMENSION, PHOTO_PATH, whatsappLink } from "@/lib/photo-policy";

export type Photo = {id:string;position:number;width:number;height:number};
export type DraftPhoto = {id:string}|{jpeg:string};
export type GalleryProperty = {id:string;title:string;reference:string;city:string;district:string|null;price:string;status:string;photos:Photo[]};
type ShareCustomer = {id:string;name:string;phone:string;whatsappConsent:boolean};

const paths:Record<string,React.ReactNode>={
  leads:<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/></>,
  dashboard:<><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
  properties:<><path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h1m4 0h1m-6 4h1m4 0h1M10 21v-4h4v4"/></>,
  customers:<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m1-16a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5v2"/></>,
  matches:<><path d="m12 3 9 9-9 9-9-9 9-9Z"/><path d="m8 12 3 3 5-6"/></>,
  deals:<><path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4"/></>,
  whatsapp:<><path d="M21 12a9 9 0 0 1-13 8l-5 1 1-5a9 9 0 1 1 17-4Z"/><path d="M8 8c0 4 4 8 8 8l1-3-3-1-1 1-2-2 1-1-1-3-3 1Z"/></>,
  settings:<><circle cx="12" cy="12" r="3"/><path d="m10 3-1 3-3 1-3-1-1 4 3 2 1 3-1 3 4 2 2-2 3-1 3 1 3-4-2-2-1-3 1-3-4-2-2 2-2-1Z"/></>,
  camera:<><rect x="3" y="6" width="18" height="15" rx="2"/><path d="m7 6 2-3h6l2 3"/><circle cx="12" cy="13" r="4"/></>,
  upload:<><path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/></>,
  image:<><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2"/><path d="m3 17 5-5 4 4 4-6 5 7"/></>,
  search:<><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></>,
  plus:<path d="M12 5v14M5 12h14"/>,
  chevron:<path d="m9 18 6-6-6-6"/>,
  logout:<><path d="M10 3H4v18h6m5-5 5-4-5-4m-6 4h11"/></>,
};
export function Icon({name,size=20}:{name:string;size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]??paths.properties}</svg>;
}
async function compressedJPEG(file:File) {
  if(!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)&&!/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name))throw Error("اختر صور JPG أو PNG أو WebP");
  if(file.size>20*1024*1024)throw Error("حجم الصورة الأصلية يتجاوز 20 ميجابايت");
  const url=URL.createObjectURL(file);
  try {
    const img=new Image();
    img.src=url;await img.decode();
    if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>60_000_000)throw Error("أبعاد الصورة كبيرة جداً");
    const canvas=document.createElement("canvas");
    const ctx=canvas.getContext("2d");if(!ctx)throw Error("المتصفح لا يدعم معالجة الصور");
    let scale=Math.min(1,MAX_PHOTO_DIMENSION/Math.max(img.naturalWidth,img.naturalHeight));
    for(let attempt=0;attempt<9;attempt++) {
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL("image/jpeg",attempt<3?.86-attempt*.12:.72);
      const jpeg=data.split(",")[1];
      if(jpeg&&Math.ceil(jpeg.length*3/4)<=MAX_PHOTO_BYTES)return jpeg;
      if(attempt>=2)scale*=.8;
    }
    throw Error("تعذر ضغط الصورة إلى الحجم المسموح");
  } finally {URL.revokeObjectURL(url);}
}
const photoSrc=(photo:DraftPhoto)=>"id" in photo?PHOTO_PATH(photo.id):"data:image/jpeg;base64,"+photo.jpeg;
export function PhotoEditor({photos,onChange,onBusy,disabled}:{photos:DraftPhoto[];onChange:(photos:DraftPhoto[])=>void;onBusy:(busy:boolean)=>void;disabled:boolean}) {
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const add=async(files:File[])=>{
    setError("");
    if(files.length+photos.length>MAX_PHOTOS){setError("يمكن إضافة 15 صورة بحد أقصى.");return;}
    setLoading(true);onBusy(true);
    try {
      const next:DraftPhoto[]=[];
      for(const file of files) {
        try{next.push({jpeg:await compressedJPEG(file)});}catch(e){setError("لم تُضف إحدى الصور: "+(e instanceof Error?e.message:"ملف غير مدعوم"));}
      }
      onChange([...photos,...next]);
    }finally{setLoading(false);onBusy(false);}
  };
  const locked=disabled||loading;
  return <section className="photo-editor wide" aria-label="صور العقار">
    <div className="section-heading"><div><h3><Icon name="camera"/> صور العقار</h3><p>{photos.length} من {MAX_PHOTOS} · يتم ضغط الصور تلقائياً</p></div>{photos.length>0&&<span className="tag">الأولى هي صورة الغلاف</span>}</div>
    <div className="upload-area" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!locked)void add(Array.from(e.dataTransfer.files));}}>
      <input aria-label="رفع صور العقار" ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple disabled={locked||photos.length>=MAX_PHOTOS} onChange={e=>{const files=Array.from(e.currentTarget.files||[]);e.currentTarget.value="";if(files.length)void add(files);}} className="file-input"/>
      <Icon name="upload" size={26}/><button type="button" disabled={locked||photos.length>=MAX_PHOTOS} onClick={()=>input.current?.click()}>{loading?"جارٍ تجهيز الصور…":"اختيار صور من الجهاز"}</button><small>أو اسحب الصور هنا · JPG / PNG / WebP</small>
    </div>
    {error&&<div className="alert error" role="alert">{error}</div>}
    {photos.length>0&&<div className="photo-drafts">{photos.map((p,i)=><div className="draft-photo" key={"id" in p?p.id:i}>
      <img src={photoSrc(p)} alt={"صورة "+(i+1)}/>
      {i===0?<span className="cover-label">الغلاف</span>:<button type="button" disabled={locked} onClick={()=>onChange([p,...photos.filter((_,j)=>j!==i)])} className="cover-button">جعلها غلافاً</button>}
      <button type="button" className="remove-photo" aria-label={"حذف الصورة "+(i+1)} disabled={locked} onClick={()=>onChange(photos.filter((_,j)=>j!==i))}>×</button>
    </div>)}</div>}
  </section>;
}
export function PhotoCover({property,onClick}:{property:GalleryProperty;onClick:()=>void}) {
  return <button type="button" className={"property-cover"+(!property.photos?.length?" no-photo":"")} onClick={onClick} aria-label={"صور "+property.title}>
    {property.photos?.length?<>
      <img loading="lazy" src={PHOTO_PATH(property.photos[0].id)} alt={"صورة "+property.title}/>
      <span className="photo-count"><Icon name="image" size={16}/>{property.photos.length}</span></>:<><Icon name="properties" size={42}/><span>لا توجد صور للعقار</span></>}
  </button>;
}
export function MediaDialog({property,customers,initialCustomer,onClose,onRevoked,onShareCreated}:{property:GalleryProperty;customers:ShareCustomer[];initialCustomer?:string;onClose:()=>void;onRevoked:()=>void;onShareCreated:()=>void}) {
  const [index,setIndex]=useState(0);
  const [customerId,setCustomerId]=useState(initialCustomer||"");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [link,setLink]=useState("");
  const [files,setFiles]=useState<File[]>([]);
  const [selected,setSelected]=useState<string[]>(property.photos?.map(p=>p.id)||[]);
  const customer=customers.find(c=>c.id===customerId&&c.whatsappConsent);
  const photo=property.photos?.[index];
  const shareable=property.status==="AVAILABLE"&&!!property.photos?.length;
  const call=async(action:string,data?:unknown)=>{
    const res=await fetch("/api/crm",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,id:property.id,data})});
    const body=await res.json();if(!res.ok)throw Error(body.error||"تعذر تنفيذ العملية");return body;
  };
  const createLink=async()=>{
    if(!customer||!shareable)return;
    setError("");setLink("");setBusy(true);
    try {
      const body=await call("share.create",{customerId:customer.id,confirmed:true});
      const url=window.location.origin+"/share/"+body.token;
      const msg="مرحباً "+customer.name+"، إليك عرض Right Home: "+property.title+" – "+property.city+"، السعر "+Number(property.price).toLocaleString("ar-EG")+" ج.م.\nصور وتفاصيل العقار (رابط صالح 7 أيام):\n"+url;
      setLink(whatsappLink(customer.phone,msg));onShareCreated();
    } catch(e){setError(e instanceof Error?e.message:"تعذر تجهيز الرابط");}finally{setBusy(false);}
  };
  const prepare=async()=>{
    if(!customer||!shareable||!selected.length)return;
    setError("");setFiles([]);setBusy(true);
    try{
      const next=await Promise.all(selected.map(async(id,i)=>{
        const response=await fetch(PHOTO_PATH(id),{cache:"no-store"});
        if(!response.ok)throw Error("تعذر تحميل صورة");
        return new File([await response.blob()],"Right-Home-"+(i+1)+".jpg",{type:"image/jpeg"});
      }));
      setFiles(next);
    }catch(e){setError(e instanceof Error?e.message:"تعذر تجهيز الصور");}finally{setBusy(false);}
  };
  const nativeShare=async()=>{
    if(!customer||!files.length)return;
    try{
      if(!navigator.canShare?.({files}))throw Error("هذا المتصفح لا يدعم مشاركة الملفات. احفظ الصور ثم أرفقها من واتساب.");
      await navigator.share({files,title:"Right Home – "+property.title});
    }catch(e){if(!(e instanceof DOMException&&e.name==="AbortError"))setError(e instanceof Error?e.message:"تعذر مشاركة الملفات");}
  };
  const revoke=async()=>{
    if(!window.confirm("إلغاء كل روابط عرض هذا العقار؟"))return;
    setError("");setBusy(true);
    try{await call("share.revoke");setLink("");onRevoked();}catch(e){setError(e instanceof Error?e.message:"تعذر إلغاء الروابط");}finally{setBusy(false);}
  };
  return <div className="modal-backdrop" onClick={()=>{if(!busy)onClose();}}><section className="modal media-modal" role="dialog" aria-modal="true" aria-label="معرض العقار ومشاركته" onClick={e=>e.stopPropagation()}>
    <header><div><span className="eyebrow-dark">{property.reference} · معرض العقار</span><h2>{property.title}</h2></div><button disabled={busy} aria-label="إغلاق المعرض" onClick={onClose}>×</button></header>
    {photo?<><div className="gallery-main"><img src={PHOTO_PATH(photo.id)} alt={"صورة العقار "+(index+1)}/><span className="photo-count">{index+1} / {property.photos.length}</span></div><div className="gallery-thumbs">{property.photos.map((p,i)=><button key={p.id} aria-label={"عرض الصورة "+(i+1)} aria-pressed={index===i} onClick={()=>setIndex(i)}><img src={PHOTO_PATH(p.id)} alt=""/></button>)}</div><a className="outline-link" href={PHOTO_PATH(photo.id)+"?download=1"} download>تحميل الصورة الحالية</a></>:<div className="empty"><Icon name="image" size={36}/><p>أضف صوراً من شاشة تعديل العقار أولاً.</p></div>}
    {shareable&&<section className="share-panel"><h3><Icon name="whatsapp"/> إرسال للعميل</h3><label className="field"><span>العميل (وافق على واتساب)</span><select aria-label="العميل المستلم" value={customerId} disabled={busy} onChange={e=>{setCustomerId(e.target.value);setLink("");setFiles([]);}}><option value="">اختر العميل</option>{customers.filter(c=>c.whatsappConsent).map(c=><option key={c.id} value={c.id}>{c.name} · +{c.phone}</option>)}</select></label><p className="muted-text">الرابط يعرض صور هذا العقار وبيانات العرض فقط، لمدة 7 أيام. يستطيع أي شخص يحصل عليه فتحه خلال صلاحيته.</p>
    <button className="primary" disabled={!customer||busy} onClick={()=>void createLink()}>تجهيز رابط العرض للواتساب</button>
    {link&&<a className="whatsapp-launch" href={link} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp"/> فتح واتساب وإرسال الرابط</a>}
    <details className="share-files"><summary>إرسال الصور كمرفقات فعلية من الهاتف</summary><p className="muted-text">اختر الصور ثم جهّزها. من نافذة المشاركة اختر WhatsApp ومحادثة العميل يدوياً؛ أو حمّل الصور وأرفقها في المحادثة.</p><div className="file-picker">{property.photos.map((p,i)=><label key={p.id}><input type="checkbox" checked={selected.includes(p.id)} disabled={busy} onChange={e=>{setFiles([]);setSelected(e.target.checked?[...selected,p.id]:selected.filter(id=>id!==p.id));}}/><span>صورة {i+1}</span></label>)}</div><button disabled={!customer||!selected.length||busy} onClick={()=>void prepare()}>تجهيز مرفقات الصور</button>{files.length>0&&<button className="whatsapp-button" onClick={()=>void nativeShare()}>مشاركة {files.length} صور من الهاتف</button>}</details>
    </section>}
    {error&&<div className="alert error" role="alert">{error}</div>}
    <footer><button disabled={busy} onClick={onClose}>إغلاق</button><button className="danger" disabled={busy} onClick={()=>void revoke()}>إلغاء روابط العرض السابقة</button></footer>
  </section></div>;
}
