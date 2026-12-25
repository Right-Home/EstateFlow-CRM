import { matchPropertyToCustomer } from "./matching";

const customer = {
  transactionType: "SALE" as const,
  preferredType: "APARTMENT",
  preferredCity: "New Cairo",
  budgetMin: 1_000_000,
  budgetMax: 5_000_000,
  bedroomsMin: 2,
};
const property = {
  id: "p1",
  status: "AVAILABLE" as const,
  transactionType: "SALE" as const,
  type: "APARTMENT",
  price: 3_000_000,
  city: "New Cairo",
  bedrooms: 3,
};

describe("matchPropertyToCustomer", () => {
  it("matches an available property satisfying all criteria", () => {
    expect(matchPropertyToCustomer(customer, property)).toMatchObject({ matched: true, score: 96 });
  });
  it("rejects unavailable inventory", () => {
    expect(matchPropertyToCustomer(customer, { ...property, status: "SOLD" })).toMatchObject({ matched: false, score: 0 });
  });
  it("rejects properties outside budget", () => {
    expect(matchPropertyToCustomer(customer, { ...property, price: 6_000_000 })).toMatchObject({ matched: false });
  });
  it("compares city names without case sensitivity", () => {
    expect(matchPropertyToCustomer(customer, { ...property, city: "NEW CAIRO" }).matched).toBe(true);
  });
  it("rejects too few bedrooms", () => {
    expect(matchPropertyToCustomer(customer, { ...property, bedrooms: 1 }).matched).toBe(false);
  });
});
test("normalizes Arabic location aliases and checks district, area, bathrooms",()=>{
  const c={...customer,preferredCity:"القَاهِرة الجديدة",preferredDistrict:"التجمع الخامس",areaMin:150,bathroomsMin:2};
  const p={...property,city:"New Cairo",district:"التجمع الخامس",areaSqm:160,bathrooms:2};
  expect(matchPropertyToCustomer(c,p).matched).toBe(true);
  expect(matchPropertyToCustomer(c,{...p,areaSqm:140}).matched).toBe(false);
  expect(matchPropertyToCustomer(c,{...p,bathrooms:1}).matched).toBe(false);
  expect(matchPropertyToCustomer(c,{...p,district:"التجمع الأول"}).matched).toBe(false);
});
test("blank requirements produce no irrelevant matches and rank budget headroom",()=>{
  expect(matchPropertyToCustomer({},property).matched).toBe(false);
  expect(matchPropertyToCustomer(customer,{...property,price:2000000}).score).toBeGreaterThan(matchPropertyToCustomer(customer,{...property,price:4900000}).score);
});
