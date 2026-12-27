"use strict";
const $=id=>document.getElementById(id);
const types={APARTMENT:"شقة",VILLA:"فيلا",DUPLEX:"دوبلكس",TOWNHOUSE:"تاون هاوس",COMMERCIAL:"تجاري",LAND:"أرض",OTHER:"أخرى"};
const state={operation:"",type:"",page:1,properties:new Map(),total:0,seq:0,selected:null,leadKind:"BUYER",leadProperty:null};
let favorites=new Set();try {favorites=new Set(JSON.parse(localStorage.getItem("stjohn-favorites")||"[]"));}catch{}
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
const money=p=>Number(p).toLocaleString("ar-EG",{maximumFractionDigits:2})+" ج.م";
const transaction=p=>p.transactionType==="RENT"?"للإيجار":"للبيع";
function activeButtons(value){document.querySelectorAll("[data-tab],[data-filter]").forEach(b=>{b.classList.toggle("active",(b.dataset.tab||b.dataset.filter)===value);if(b.tagName==="BUTTON")b.setAttribute("aria-pressed",String((b.dataset.tab||b.dataset.filter)===value));});}
let area=null,atlas,points;
const centers=Object.assign(Object.create(null),{"التجمع الخامس":[30.01,31.43],"الرحاب":[30.06,31.49],"مدينتي":[30.09,31.64],"madinaty":[30.09,31.64],"القاهرة الجديدة":[30.03,31.47],"new cairo":[30.03,31.47],"القاهرة":[30.044,31.236],"cairo":[30.044,31.236],"الشيخ زايد":[30.04,30.98],"6 أكتوبر":[29.94,30.92],"الجيزة":[30.01,31.21],"المعادي":[29.96,31.26],"مدينة نصر":[30.06,31.35],"مصر الجديدة":[30.09,31.33],"الإسكندرية":[31.2,29.92]});
function drawAreas(rows){
 const list=$("areaList");list.replaceChildren();
 if(window.L&&!atlas){
 atlas=L.map("areasMap",{scrollWheelZoom:false}).setView([30.04,31.3],10);
 L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(atlas);
 points=L.layerGroup().addTo(atlas);
 }
 points?.clearLayers();const bounds=[];
 for(const a of rows){
 const name=[a.district,a.city].filter(Boolean).join("، ");
 const selected=area&&area.city===a.city&&area.district===a.district;
 const choose=()=>{area=a;$("type").value="APARTMENT";load(false);$("propertyGrid").scrollIntoView({behavior:"smooth"});};
 const b=el("button","chip"+(selected?" active":""),name+" · "+a._count._all+" · من "+money(a._min.price));b.onclick=choose;list.append(b);
 const pos=a._max.areaPoint?a._max.areaPoint.split(",").map(Number):centers[(a.district||a.city).trim().toLowerCase()];
 if(!pos||!points)continue;
 bounds.push(pos);
 L.marker(pos,{title:name,icon:L.divIcon({className:"area-pin"+(selected?" on":""),html:String(a._count._all),iconSize:[46,34]})}).addTo(points).bindTooltip(document.createTextNode(name+" · من "+money(a._min.price))).on("click",choose);
 }
 if(bounds.length)atlas.fitBounds(bounds,{padding:[35,35],maxZoom:13});
 $("mapNote").textContent=rows.length?"اختر عدد الشقق على الخريطة أو اسم المنطقة لعرض النتائج. العلامات لمراكز المناطق التقريبية."+(bounds.length<rows.length?" بعض المناطق متاحة بالقائمة فقط.":""):"لا توجد شقق منشورة بهذه المواصفات.";
}
$("allAreas").onclick=()=>{area=null;$("type").value="APARTMENT";load(false);};
$("searchForm").addEventListener("submit",()=>{area=null;},true);

function setFilter(filter,scroll=true){area=null;
 state.operation=filter==="sale"?"SALE":filter==="rent"?"RENT":"";
 const desired={villa:"VILLA",apartment:"APARTMENT",commercial:"COMMERCIAL"}[filter]||"";
 $("type").value=desired;activeButtons(filter);load(false);if(scroll)$("properties").scrollIntoView({behavior:"smooth"});
}
function makeCard(p){
 const card=el("article","property");const visual=el("div","visual");
 if(p.photos.length){const img=el("img");img.src=p.photos[0];img.alt=p.title;img.loading="lazy";visual.append(img);}else visual.append(el("div","no-image","لا توجد صور منشورة"));
 const badge=el("span","badge",transaction(p));visual.append(badge);
 const heart=el("button","heart",favorites.has(p.id)?"♥":"♡");heart.type="button";heart.setAttribute("aria-label","حفظ "+p.title);heart.setAttribute("aria-pressed",String(favorites.has(p.id)));heart.addEventListener("click",e=>{e.stopPropagation();if(favorites.has(p.id))favorites.delete(p.id);else favorites.add(p.id);heart.textContent=favorites.has(p.id)?"♥":"♡";heart.setAttribute("aria-pressed",String(favorites.has(p.id)));try{localStorage.setItem("stjohn-favorites",JSON.stringify([...favorites]));}catch{}});visual.append(heart);visual.addEventListener("click",()=>openProperty(p.id));
 const info=el("div","info");info.append(el("div","price",money(p.price)),el("div","title",p.title),el("div","location",[p.city,p.district].filter(Boolean).join(" · ")));
 const specs=el("div","specs");for(const [key,value] of [["النوع",types[p.type]],["الغرف",p.bedrooms],["الحمامات",p.bathrooms],["المساحة",p.areaSqm?Number(p.areaSqm)+" م²":null]])if(value!==null&&value!==undefined)specs.append(el("span","",key+": "+value));
 const btn=el("button","btn btn-dark","عرض التفاصيل");btn.type="button";btn.addEventListener("click",()=>openProperty(p.id));info.append(specs,btn);card.append(visual,info);return card;
}
async function load(append=false){
 const seq=++state.seq;const page=append?state.page+1:1;const params=new URLSearchParams({page:String(page),sort:$("sort").value});
 for(const [key,val] of Object.entries({q:$("q").value.trim(),operation:state.operation,type:$("type").value,beds:$("beds").value,max:$("maxPrice").value}))if(val)params.set(key,val);
 $("resultText").textContent="جارٍ تحميل العقارات...";$("loadMore").disabled=true;
 try{
  if(area){params.set("areaCity",area.city);params.set("areaDistrict",area.district||"");}
  const res=await fetch("/api/website?"+params,{cache:"no-store"});const body=await res.json();if(seq!==state.seq)return;
  if(!res.ok)throw Error(body.error||"تعذر تحميل العقارات");
  if(!append){state.properties.clear();$("propertyGrid").replaceChildren();}
  body.properties.forEach(p=>{state.properties.set(p.id,p);$("propertyGrid").append(makeCard(p));});
  state.page=body.page;state.total=body.total;$("resultText").textContent=body.total+" عقار متاح مطابق للبحث";
  if(!state.properties.size)$("propertyGrid").append(el("div","empty-result","لا توجد عقارات منشورة مطابقة الآن. أرسل طلبك وسنساعدك في البحث."));
  $("loadMore").hidden=state.properties.size>=body.total;$("loadMore").disabled=false;
  const cities=[...new Set([...state.properties.values()].map(p=>p.city).filter(Boolean))];
  renderCities(cities);if(!append)drawAreas(body.areas||[]);
 }catch(e){if(seq!==state.seq)return;$("resultText").textContent="تعذر تحميل العقارات";if(!append)$("propertyGrid").replaceChildren(el("div","empty-result",e.message));$("loadMore").hidden=true;}
}
function renderCities(cities){const grid=$("cityGrid");grid.replaceChildren();for(const city of cities.slice(0,12)){const b=el("button","city-tile",city);b.type="button";b.append(el("small","","عرض العقارات ←"));b.addEventListener("click",()=>{$("q").value=city;setFilter("all");});grid.append(b);}if(!cities.length)grid.append(el("p","location","ستظهر المناطق فور نشر العقارات المتاحة."));}
function openProperty(id){
 const p=state.properties.get(id);if(!p)return;state.selected=p;
 const box=$("addressMap");box.replaceChildren();
 const specs=document.createElement("p");specs.textContent=[p.floor&&"الدور "+p.floor,p.finishing,p.view].filter(Boolean).join(" · ");box.append(specs);
 if(p.mapAddress){
 const q=encodeURIComponent([p.mapAddress,p.district,p.city,"مصر"].filter(Boolean).join(", "));
 const link=document.createElement("a");link.href="https://www.google.com/maps/search/?api=1&query="+q;link.target="_blank";link.rel="noopener noreferrer";link.textContent="فتح في خرائط Google · "+p.mapAddress;
 const frame=document.createElement("iframe");frame.title="خريطة العقار";frame.loading="lazy";frame.referrerPolicy="no-referrer";frame.style.cssText="width:100%;height:240px;border:0;border-radius:16px;margin:12px 0";frame.src="https://www.google.com/maps?q="+q+"&output=embed";box.append(link,frame);
 }
 $("modalTitle").textContent=p.title;$("modalStatus").textContent=transaction(p)+" · "+p.reference;$("modalPrice").textContent=money(p.price);$("modalLocation").textContent=[p.city,p.district].filter(Boolean).join(" · ");$("modalDesc").textContent=p.publicDescription||"تواصل معنا للاستفسار عن تفاصيل العقار.";
 $("modalImg").hidden=!p.photos.length;$("modalPlaceholder").hidden=!!p.photos.length;if(p.photos.length)$("modalImg").src=p.photos[0];
 $("modalDetails").replaceChildren();for(const [label,value] of [["النوع",types[p.type]],["المساحة",p.areaSqm?Number(p.areaSqm)+" م²":null],["غرف النوم",p.bedrooms],["الحمامات",p.bathrooms],["كود العقار",p.reference]]){if(value==null)continue;const d=el("div","detail");d.append(el("small","",label),el("b","",value));$("modalDetails").append(d);}
 $("modalGallery").replaceChildren();p.photos.forEach((src,i)=>{const b=el("button");b.type="button";b.setAttribute("aria-label","عرض الصورة "+(i+1));b.setAttribute("aria-pressed",String(i===0));const img=el("img");img.src=src;img.alt="";b.append(img);b.addEventListener("click",()=>{$("modalImg").src=src;[...$("modalGallery").children].forEach(x=>x.setAttribute("aria-pressed",String(x===b)));});$("modalGallery").append(b);});
 $("propertyModal").showModal();
}
function showLead(kind,property=null){
 state.leadKind=kind;state.leadProperty=property;$("leadForm").reset();$("leadForm").hidden=false;$("leadSuccess").hidden=true;$("leadMessage").hidden=true;$("leadSubmit").disabled=false;
 $("leadTitle").textContent=kind==="SELLER"?"أعلن عن عقارك":"اطلب عقارًا";$("budgetLabel").firstChild.textContent=kind==="SELLER"?"السعر المطلوب":"أقصى ميزانية";
 $("leadSubtitle").textContent=property?"العقار: "+property.title+" · "+property.reference:"أرسل مواصفاتك وسنراجع الطلب.";
 const form=$("leadForm").elements;if(property){form.transactionType.value=property.transactionType;form.preferredType.value=property.type;form.city.value=property.city;form.district.value=property.district||"";}
 if($("propertyModal").open)$("propertyModal").close();$("leadModal").showModal();
}
$("leadForm").addEventListener("submit",async e=>{
 e.preventDefault();const form=new FormData(e.currentTarget),get=k=>String(form.get(k)||"").trim(),num=k=>get(k)===""?null:Number(get(k));
 const data={kind:state.leadKind,propertyId:state.leadProperty?.id||null,name:get("name"),phone:get("phone"),email:get("email"),city:get("city"),district:get("district"),preferredType:get("preferredType")||null,transactionType:get("transactionType")||null,budgetMax:num("budgetMax"),bedroomsMin:num("bedroomsMin"),areaMin:num("areaMin"),message:get("message"),privacyConsent:form.has("privacyConsent"),whatsappConsent:form.has("whatsappConsent"),website:get("website")};
 $("leadSubmit").disabled=true;$("leadSubmit").textContent="جارٍ إرسال الطلب...";$("leadMessage").hidden=true;
 try{const res=await fetch("/api/website",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});const body=await res.json();if(!res.ok)throw Error(body.error||"تعذر إرسال الطلب");$("leadForm").hidden=true;$("leadSuccess").hidden=false;}catch(e){$("leadMessage").textContent=e.message;$("leadMessage").hidden=false;}finally{$("leadSubmit").disabled=false;$("leadSubmit").textContent="إرسال الطلب";}
});
document.querySelectorAll("[data-tab],[data-filter]").forEach(b=>b.addEventListener("click",e=>{e.preventDefault();setFilter(b.dataset.tab||b.dataset.filter,!b.hasAttribute("data-tab"));}));
document.querySelectorAll("[data-buyer]").forEach(b=>b.addEventListener("click",()=>showLead("BUYER")));document.querySelectorAll("[data-seller]").forEach(b=>b.addEventListener("click",()=>showLead("SELLER")));
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$ (b.dataset.close).close()));
$("privacyOpen").addEventListener("click",()=>$("privacyModal").showModal());$("inquireProperty").addEventListener("click",()=>showLead("BUYER",state.selected));$("searchForm").addEventListener("submit",e=>{e.preventDefault();load(false);$("properties").scrollIntoView({behavior:"smooth"});});
$("sort").addEventListener("change",()=>load(false));$("loadMore").addEventListener("click",()=>load(true));document.querySelector("[data-reset]").addEventListener("click",()=>{$("searchForm").reset();$("sort").value="new";setFilter("all");});load(false);
