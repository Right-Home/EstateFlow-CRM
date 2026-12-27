import ExcelJS from "exceljs";
import { readImportWorkbook,importTemplate,checkZip } from "./excel-import";
import { checkImportRows, mapHeaders } from "./import-data";
test("real XLSX template uses Arabic headers and preserves customer phone text",async()=>{
 const bytes=await importTemplate("customer");const wb=new ExcelJS.Workbook();await wb.xlsx.load(Buffer.from(bytes) as unknown as ExcelJS.Buffer);
 const sheet=wb.worksheets[0];expect(sheet.getCell("A1").value).toBe("اسم العميل");sheet.addRow(["عميل جديد","01012345678","","شراء","شقة","القاهرة الجديدة","التجمع الخامس",1000000,4000000,2,1,110,"","نعم"]);
 const rows=await readImportWorkbook("customer",Buffer.from(await wb.xlsx.writeBuffer()),"customers.xlsx");
 const checked=checkImportRows("customer",rows,new Set());expect(checked[0].error).toBeUndefined();expect(checked[0].key).toBe("201012345678");expect(checked[0].input?.areaMin).toBe(110);
});
test("CSV supports Arabic digits and skips duplicate or invalid rows",async()=>{
 const csv=Buffer.from("كود العقار,اسم العقار,نوع العقار,نوع العملية,السعر,المدينة\nA-10,شقة اختبار,شقة,بيع,٢٥٠٠٠٠٠,القاهرة\nA-10,تكرار,شقة,بيع,2000000,القاهرة\nB-11,غير صالح,فيلا,بيع,-1,القاهرة");
 const rows=await readImportWorkbook("property",csv,"properties.csv");const checked=checkImportRows("property",rows,new Set());
 expect(checked[0].input?.price).toBe(2500000);expect(checked[1].error).toContain("مكرر");expect(checked[2].error).toBeTruthy();
 expect(checkImportRows("property",rows,new Set(["A-10"]))[0].error).toContain("مكرر");
});
test("rejects missing columns, oversized workbooks, malformed ZIP and formulas",async()=>{
 expect(()=>mapHeaders("property",["reference","title"])).toThrow();
 expect(()=>checkZip(Buffer.from("broken"))).toThrow();
 const wb=new ExcelJS.Workbook();const sheet=wb.addWorksheet("Properties");sheet.addRow(["reference","title","type","transactionType","price","city"]);sheet.addRow(["R1","Test","APARTMENT","SALE",{formula:"1+1",result:2},"Cairo"]);
 const rows=await readImportWorkbook("property",Buffer.from(await wb.xlsx.writeBuffer()),"formula.xlsx");expect(checkImportRows("property",rows,new Set())[0].error).toContain("معادلة");
});
test("500 code-free units, repeated files and row limit",async()=>{
 const lines=["title,type,transactionType,price,city",...Array.from({length:500},(_,i)=>"Unit "+i+",APARTMENT,SALE,500000,Cairo")];
 const read=()=>readImportWorkbook("property",Buffer.from(lines.join("\n")),"stock.csv");
 const rows=await read();
 const checked=checkImportRows("property",rows,new Set());
 const keys=new Set(checked.map(r=>r.key));
 expect(keys.size).toBe(500);
 expect(checked.every(r=>!r.error)).toBe(true);
 expect(checkImportRows("property",rows,keys).every(r=>r.error)).toBe(true);
 lines.push("Extra,APARTMENT,SALE,500000,Cairo");
 await expect(read()).rejects.toThrow();
});
