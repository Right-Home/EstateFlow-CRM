export const templateName="right_home_match_ar_v1";
export const templateBody="أهلًا {{1}} 👋\nاخترنا لك عقارًا يناسب طلبك من *Right Home*.\n\n🏡 *الوحدة والموقع*\n{{2}}\n\n💰 *السعر*\n{{3}}\n\nهل تحب نرتّب لك معاينة؟ ردّ بالموعد المناسب، وفريقنا هيتواصل معاك.";
export const templateFooter="Right Home • فريق الاستشارات العقارية";
export const examples=["أحمد","شقة ١٥٠ م² — القاهرة الجديدة","3,500,000 EGP"];
export function preview(values=examples){return templateBody.replace(/\{\{(\d)\}\}/g,(_,i)=>values[Number(i)-1]);}
