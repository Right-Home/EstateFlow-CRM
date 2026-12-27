import ExcelJS from "exceljs";
import { Readable } from "node:stream";
import { inflateRawSync } from "node:zlib";
import { fields, mapHeaders, MAX_IMPORT_ROWS, type ImportKind, type RawImportRow } from "./import-data";
export const MAX_FILE_BYTES=2*1024*1024;
// Check ZIP central-directory declared size and entry count before ExcelJS decompresses.
export function checkZip(buffer:Buffer) {
 let end=-1;for(let i=buffer.length-22;i>=Math.max(0,buffer.length-65557);i--)if(buffer.readUInt32LE(i)===0x06054b50){end=i;break;}
 if(end<0)throw Error("ملف XLSX تالف");
 const count=buffer.readUInt16LE(end+10),offset=buffer.readUInt32LE(end+16),size=buffer.readUInt32LE(end+12);
 if(count>200||offset+size>end||buffer.readUInt16LE(end+4)!==0||buffer.readUInt16LE(end+6)!==0)throw Error("ملف Excel كبير أو غير مدعوم");
 let pos=offset,total=0;
 for(let i=0;i<count;i++){
  if(pos+46>buffer.length||buffer.readUInt32LE(pos)!==0x02014b50)throw Error("بنية ملف Excel غير صالحة");
  const flags=buffer.readUInt16LE(pos+8),method=buffer.readUInt16LE(pos+10),compressed=buffer.readUInt32LE(pos+20),uncompressed=buffer.readUInt32LE(pos+24);
  if(flags&1||![0,8].includes(method)||compressed>MAX_FILE_BYTES)throw Error("ملف Excel مشفر أو غير مدعوم");
  total+=uncompressed;if(total>16*1024*1024||uncompressed>8*1024*1024)throw Error("محتويات Excel كبيرة جداً");
  const local=buffer.readUInt32LE(pos+42);
  if(local+30>offset||buffer.readUInt32LE(local)!==0x04034b50)throw Error("بنية ZIP غير صالحة");
  const begin=local+30+buffer.readUInt16LE(local+26)+buffer.readUInt16LE(local+28);
  if(begin+compressed>offset)throw Error("ملف ZIP تالف");
  const raw=buffer.subarray(begin,begin+compressed);
  const length=method===0?raw.length:inflateRawSync(raw,{maxOutputLength:Math.max(1,uncompressed+1)}).length;
  if(length!==uncompressed)throw Error("حجم محتويات ZIP غير صحيح");
  pos+=46+buffer.readUInt16LE(pos+28)+buffer.readUInt16LE(pos+30)+buffer.readUInt16LE(pos+32);
 }
}
export async function readImportWorkbook(kind:ImportKind,buffer:Buffer,fileName:string) {
 if(!buffer.length||buffer.length>MAX_FILE_BYTES)throw Error("حد حجم الملف 2 ميجابايت");
 const workbook=new ExcelJS.Workbook();
 let sheet:ExcelJS.Worksheet;
 if(/\.xlsx$/i.test(fileName)){checkZip(buffer);await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);sheet=workbook.worksheets[0];}
 else if(/\.csv$/i.test(fileName)){sheet=await workbook.csv.read(Readable.from([buffer.toString("utf8").replace(/^\uFEFF/,"")]),{map:v=>v});}
 else throw Error("استخدم ملف Excel بصيغة XLSX أو CSV");
 if(!sheet||sheet.rowCount<2||sheet.rowCount>MAX_IMPORT_ROWS+1||sheet.columnCount>50)throw Error("استخدم الشيت الأول بعناوين في الصف الأول وبحد أقصى 500 صف و50 عموداً");
 const header=sheet.getRow(1);const headers=Array.from({length:sheet.columnCount},(_,i)=>header.getCell(i+1).text);
 const keys=mapHeaders(kind,headers);const rows:RawImportRow[]=[];
 for(let i=2;i<=sheet.rowCount;i++){
  const row=sheet.getRow(i);if(!row.hasValues)continue;
  const cells:Record<string,unknown>={};let parseError:string|undefined;
  keys.forEach((key,j)=>{
   if(!key)return;const cell=row.getCell(j+1);
   if(cell.type===ExcelJS.ValueType.Formula){parseError="الصف يحتوي على معادلة؛ انسخ القيم فقط";return;}
   const v=cell.value;
   cells[key]=typeof v==="string"||typeof v==="number"||typeof v==="boolean"?v:cell.text;
  });
  if(Object.values(cells).every(v=>String(v??"").trim()==="")&&!parseError)continue;
  rows.push({row:i,cells,parseError});
 }
 return rows;
}
export async function importTemplate(kind:ImportKind) {
 const workbook=new ExcelJS.Workbook();const sheet=workbook.addWorksheet(kind==="property"?"العقارات":"العملاء",{views:[{rightToLeft:true,state:"frozen",ySplit:1}]});
 sheet.columns=fields[kind].map(f=>({header:f.label,key:f.key,width:Math.max(20,f.label.length+7)}));
 sheet.getRow(1).eachCell(cell=>{cell.font={bold:true,color:{argb:"FFFFFFFF"}};cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF176D5E"}};cell.alignment={vertical:"middle",horizontal:"center"};});
 sheet.getRow(1).height=27;
 const sample=workbook.addWorksheet("تعليمات",{views:[{rightToLeft:true}]});
 sample.getColumn(1).width=100;
 sample.addRows([["املأ البيانات في الشيت الأول فقط، ولا تغيّر أسماء الأعمدة."],["الحد 500 صف لكل ملف. لا تضع معادلات، انسخ القيم فقط."],["نوع العقار: شقة، فيلا، دوبلكس، تاون هاوس، تجاري، أرض، أخرى."],["نوع العملية: بيع أو إيجار. الحالة: متاح أو غير نشط."],["اكتب الهاتف كنص، ووافق على واتساب فقط عند وجود موافقة فعلية من صاحب الرقم."],["بالنسبة للعقارات، الكود تلقائي للصفوف المتطابقة، أدخل كودًا مختلفًا للوحدات المتشابهة. الأسعار والمدن والأسماء والأنواع مطلوبة. العميل يحتاج الاسم والهاتف."],["لا يتم نشر العقارات أو استبدال السجلات الحالية باستيراد الملف."]]);
 if(kind==="customer")sheet.getColumn("phone").numFmt="@";
 return new Uint8Array(await workbook.xlsx.writeBuffer());
}
