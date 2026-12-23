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
    expect(matchPropertyToCustomer(customer, property)).toMatchObject({ matched: true, score: 100 });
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
