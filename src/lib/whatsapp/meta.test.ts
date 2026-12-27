import {checkTemplate,verifyNumber,payload} from "./meta";
import {templateName,templateBody,examples,preview} from "./template";
const config={phoneNumber:"201000000000",phoneNumberId:"12",businessAccountId:"34",templateName,templateLanguage:"ar"};
const mock=jest.spyOn(global,"fetch");
afterEach(()=>mock.mockReset());
afterAll(()=>mock.mockRestore());
const reply=(data:unknown)=>mock.mockResolvedValueOnce(Response.json(data));
test("verifies WABA membership and number",async()=>{
 reply({data:[{id:"12",display_phone_number:"+20 100 000 0000",code_verification_status:"VERIFIED"}]});
 await verifyNumber(config,"demo");expect(mock.mock.calls[0][0]).toContain("/34/phone_numbers?");
});
test("rejects wrong number and provider refusal without echoing secrets",async()=>{
 reply({data:[{id:"12",display_phone_number:"123"}]});await expect(verifyNumber(config,"demo")).rejects.toThrow(/رقم/);
 reply({error:{code:190,message:"secret"}});await expect(verifyNumber(config,"demo")).rejects.toThrow(/190/);
});
test("submits Arabic marketing template only when missing",async()=>{
 reply({data:[]});reply({id:"123",status:"PENDING"});
 expect(await checkTemplate(config,"demo",true)).toContain("PENDING");
 const req=JSON.parse(String(mock.mock.calls[1][1]?.body));expect(req.category).toBe("MARKETING");expect(req.components[0].example.body_text[0]).toEqual(examples);
});
test("blocks pending template and malformed body",async()=>{
 for(const status of ["PENDING","APPROVED"]){reply({data:[{name:templateName,language:"ar",status,components:[{type:"BODY",text:"bad"}]}]});await expect(checkTemplate(config,"demo")).rejects.toThrow();}
});
test("approved template uses the correct recipient and ordered parameters",async()=>{
 reply({data:[{name:templateName,language:"ar",status:"APPROVED",components:[{type:"BODY",text:templateBody}]}]});
 await checkTemplate(config,"demo",true);expect(mock).toHaveBeenCalledTimes(1);
 const data=payload(config,"201111111111",examples);expect(data.to).toBe("201111111111");expect(data.template.components[0].parameters.map(p=>p.text)).toEqual(examples);expect(preview()).not.toContain("{{");
});
