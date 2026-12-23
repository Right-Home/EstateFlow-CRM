import { customerInputSchema, propertyInputSchema } from "./validation";

describe("propertyInputSchema", () => {
  const validProperty = {
    reference: "RH-1001",
    title: "Modern apartment in New Cairo",
    type: "APARTMENT",
    transactionType: "SALE",
    price: 3_500_000,
    city: "Cairo",
  };

  it("accepts a valid property and defaults currency to EGP", () => {
    expect(propertyInputSchema.parse(validProperty).currency).toBe("EGP");
  });

  it("rejects a zero or negative price", () => {
    expect(propertyInputSchema.safeParse({ ...validProperty, price: 0 }).success).toBe(false);
  });

  it("rejects an invalid transaction type", () => {
    expect(propertyInputSchema.safeParse({ ...validProperty, transactionType: "LEASE" }).success).toBe(false);
  });
});

describe("customerInputSchema", () => {
  it("accepts a customer with a valid budget range", () => {
    expect(customerInputSchema.safeParse({
      name: "Test Customer",
      phone: "+201000000000",
      budgetMin: 1_000_000,
      budgetMax: 2_000_000,
    }).success).toBe(true);
  });

  it("rejects a minimum budget greater than the maximum", () => {
    const result = customerInputSchema.safeParse({
      name: "Test Customer",
      phone: "+201000000000",
      budgetMin: 3_000_000,
      budgetMax: 2_000_000,
    });
    expect(result.success).toBe(false);
  });
});
