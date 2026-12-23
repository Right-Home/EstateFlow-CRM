export type MatchProperty = {
  id: string;
  status: "AVAILABLE" | "RESERVED" | "SOLD" | "RENTED" | "INACTIVE";
  transactionType: "SALE" | "RENT";
  type: string;
  price: number;
  city: string;
  bedrooms?: number | null;
};

export type MatchCustomer = {
  transactionType?: "SALE" | "RENT" | null;
  preferredType?: string | null;
  preferredCity?: string | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  bedroomsMin?: number | null;
};

export function matchPropertyToCustomer(
  customer: MatchCustomer,
  property: MatchProperty,
): { matched: boolean; score: number; reasons: string[] } {
  const reasons: string[] = [];
  if (property.status !== "AVAILABLE") return { matched: false, score: 0, reasons: ["Property is not available"] };
  if (customer.transactionType && customer.transactionType !== property.transactionType) return { matched: false, score: 0, reasons: ["Transaction type mismatch"] };
  if (customer.preferredType && customer.preferredType !== property.type) return { matched: false, score: 0, reasons: ["Property type mismatch"] };
  if (customer.preferredCity && customer.preferredCity.trim().toLowerCase() !== property.city.trim().toLowerCase()) return { matched: false, score: 0, reasons: ["City mismatch"] };
  if (customer.budgetMin != null && property.price < customer.budgetMin) return { matched: false, score: 0, reasons: ["Below minimum budget"] };
  if (customer.budgetMax != null && property.price > customer.budgetMax) return { matched: false, score: 0, reasons: ["Above maximum budget"] };
  if (customer.bedroomsMin != null && (property.bedrooms ?? 0) < customer.bedroomsMin) return { matched: false, score: 0, reasons: ["Not enough bedrooms"] };

  let score = 60;
  if (customer.transactionType) score += 10;
  if (customer.preferredType) score += 10;
  if (customer.preferredCity) score += 10;
  if (customer.budgetMax != null) score += 5;
  if (customer.bedroomsMin != null) score += 5;
  reasons.push("Available inventory", "All supplied customer requirements satisfied");
  return { matched: true, score: Math.min(score, 100), reasons };
}
