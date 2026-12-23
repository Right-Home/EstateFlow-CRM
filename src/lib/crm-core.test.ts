import { hashPassword, verifyPassword, phoneDigits, tokenHash, canChangeDeal, inventoryState } from "./crm-core";
import { customerSchema, propertySchema, whatsappSchema } from "./crm-input";

test("password hashing uses independent random salts and verifies only the original password",()=>{
  const one=hashPassword("right-home-password-1"),two=hashPassword("right-home-password-1");
  expect(one).not.toBe(two);
  expect(verifyPassword("right-home-password-1",one)).toBe(true);
  expect(verifyPassword("wrong-password",one)).toBe(false);
  expect(verifyPassword("wrong-password","invalid")).toBe(false);
  expect(tokenHash("test")).toHaveLength(64);
});
test("Egyptian and international numbers are normalized",()=>{
  expect(phoneDigits("01012345678")).toBe("201012345678");
  expect(phoneDigits("+20 101 234 5678")).toBe("201012345678");
  expect(phoneDigits("٠١٠١٢٣٤٥٦٧٨")).toBe("201012345678");
  expect(phoneDigits("123")).toBeNull();
});
test("deal lifecycle prevents reversing completed or cancelled transactions",()=>{
  expect(canChangeDeal("LEAD","RESERVED")).toBe(true);
  expect(canChangeDeal("RESERVED","CANCELLED")).toBe(true);
  expect(canChangeDeal("RESERVED","LEAD")).toBe(false);
  expect(canChangeDeal("COMPLETED","CANCELLED")).toBe(false);
  expect(canChangeDeal("CANCELLED","RESERVED")).toBe(false);
  expect(inventoryState("SALE","COMPLETED")).toBe("SOLD");
  expect(inventoryState("RENT","COMPLETED")).toBe("RENTED");
  expect(inventoryState("SALE","RESERVED")).toBe("RESERVED");
  expect(inventoryState("SALE","CANCELLED")).toBeNull();
});
test("invalid amounts, budget ranges and cloud sender credentials are rejected",()=>{
  expect(customerSchema.safeParse({name:"Test",phone:"01012345678",budgetMin:100000,budgetMax:50000}).success).toBe(false);
  expect(propertySchema.safeParse({reference:"RH1",title:"Apartment",type:"APARTMENT",transactionType:"SALE",city:"Cairo",price:-1}).success).toBe(false);
  expect(whatsappSchema.safeParse({label:"Phone",phoneNumber:"01012345678",mode:"CLOUD"}).success).toBe(false);
  expect(whatsappSchema.safeParse({label:"Phone",phoneNumber:"01012345678",mode:"MANUAL"}).success).toBe(true);
});
