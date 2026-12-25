"use client";
import { useState } from "react";
import { Icon } from "./property-media";
import type { CheckedRow,ImportKind,RawImportRow } from "@/lib/import-data";
export function ExcelImporter({kind,onClose,onImported}:{kind:ImportKind;onClose:()=>void;onImported:(message:string)=>Promise<void>}) {
 const [file,setFile]=useState<File|null>(null),[preview,setPreview]=useState<CheckedRow[]>([]),[raw,setRaw]=useState<RawImportRow[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[result,setResult]=useState(""),[done,setDone]=useState(false);
 const valid=preview.filter(row=>!row.error).length;
 const request=async(body:FormData|string)=>{
  const res=await fetch("/api/import",{method:"POST",headers:{"X-CRM-Import":"1",...(typeof body==="string"?{"Content-Type":"application/json"}:{})},body});
  const r=await res.json();if(!res.ok)throw new Error(r.error||"تعذر الاستيراد");return r;
 };
 const inspect=async()=>{
  if(!file)return;setBusy(true);setError("");setResult("");setPreview([]);setRaw([]);
  try{const form=new FormData();form.append("kind",kind);form.append("file",file);const r=await request(form);setPreview(r.rows);setRaw(r.raw);}catch(e){setError(e instanceof Error?e.message:"تعذر قراءة الملف");}finally{setBusy(false);}
 };
 const submit=async()=>{
  if(!valid||done)return;setBusy(true);setError("");
  try{const r=await request(JSON.stringify({kind,rows:raw}));setPreview(r.rows);setDone(true);const msg="تم استيراد "+r.imported+" سجل · تم تجاوز "+r.skipped+" صف";setResult(msg);await onImported(msg);}catch(e){setError(e instanceof Error?e.message:"تعذر الحفظ");}finally{setBusy(false);}
 };
 return <div className="modal-backdrop" onClick={()=>{if(!busy)onClose();}}><section className="modal import-modal" aria-modal="true" role="dialog" aria-label="استيراد Excel" onClick={e=>e.stopPropagation()}>
  <header><div><span className="eyebrow-dark">EXCEL · Right Home</span><h2>استيراد {kind==="property"?"العقارات":"العملاء"}</h2></div><button aria-label="إغلاق الاستيراد" disabled={busy} onClick={onClose}>×</button></header>
  <div className="import-step"><div><strong>1. حمّل النموذج</strong><p>استخدم الأعمدة العربية أو الإنجليزية المطابقة للنموذج.</p></div><a className="outline-link" href={"/api/import?kind="+kind} download>تنزيل نموذج Excel</a></div>
  <div className="import-step"><div><strong>2. اختر الملف</strong><p>XLSX أو CSV · حتى 500 صف · 2 ميجابايت</p></div><input type="file" accept=".xlsx,.csv" aria-label="ملف Excel" disabled={busy} onChange={e=>{setFile(e.target.files?.[0]||null);setPreview([]);setRaw([]);setError("");setResult("");setDone(false);}}/><button className="primary" disabled={!file||busy||done} onClick={()=>void inspect()}><Icon name="search" size={16}/> معاينة وفحص البيانات</button></div>
  {error&&<div role="alert" className="alert error">{error}</div>}
  {preview.length>0&&<><div className="section-heading"><h3>3. مراجعة النتائج</h3><span className="tag">{preview.length} صف</span></div><div className="import-totals"><div><strong>{valid}</strong><small>صالح</small></div><div><strong>{preview.length-valid}</strong><small>مكرر أو غير صالح</small></div></div><div className="import-rows"><table><thead><tr><th>الصف</th><th>السجل</th><th>النتيجة</th></tr></thead><tbody>{preview.map(p=><tr key={p.row}><td>{p.row}</td><td>{p.label||"—"}</td><td className={p.error?"row-error":"row-ok"}>{p.error||"صالح للحفظ"}</td></tr>)}</tbody></table></div><p className="muted-text">لن يتم تعديل أي سجل موجود. {kind==="property"?"العقارات المستوردة تبقى خاصة حتى تنشرها الإدارة.":"لا تحدد موافقة واتساب إلا عند وجود موافقة فعلية من العميل."}</p></>}
  {result&&<div role="status" className="alert success">{result}</div>}
  <footer><button disabled={busy} onClick={onClose}>{done?"تم":"إلغاء"}</button>{!done&&<button className="primary" disabled={busy||!valid} onClick={()=>void submit()}>استيراد {valid} سجل صالح</button>}</footer>
 </section></div>;
}
