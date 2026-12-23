import Link from "next/link";
export default function OfflinePage() {
  return <main dir="rtl" style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24}}>
    <section style={{maxWidth:420,textAlign:"center",display:"grid",gap:18}}>
      <span style={{fontSize:25,fontWeight:800,color:"#176d5e"}}>RIGHT HOME</span>
      <h1>لا يوجد اتصال بالإنترنت</h1>
      <p>أعد الاتصال للوصول إلى بيانات الشركة. لا يتم تخزين سجلات العملاء الخاصة في ذاكرة العمل دون اتصال.</p>
      <Link href="/" style={{background:"#176d5e",color:"white",padding:"13px",borderRadius:9}}>إعادة المحاولة</Link>
    </section>
  </main>;
}
