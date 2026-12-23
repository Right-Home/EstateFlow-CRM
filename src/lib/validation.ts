import { z } from "zod";

export const propertyInputSchema = z.object({
  reference: z.string().trim().min(2).max(40),
  title: z.string().trim().min(3).max(160),
  description: z.string().max(5000).optional(),
  type: z.enum(["APARTMENT", "VILLA", "DUPLEX", "TOWNHOUSE", "COMMERCIAL", "LAND", "OTHER"]),
  transactionType: z.enum(["SALE", "RENT"]),
  price: z.coerce.number().positive(),
  currency: z.string().trim().length(3).default("EGP"),
  bedrooms: z.number().int().nonnegative().optional(),
  bathrooms: z.number().int().nonnegative().optional(),
  areaSqm: z.number().positive().optional(),
  city: z.string().trim().min(2).max(100),
  district: z.string().trim().max(100).optional(),
});

export const customerInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20),
  email: z.email().optional(),
  notes: z.string().max(5000).optional(),
  budgetMin: z.number().nonnegative().optional(),
  budgetMax: z.number().positive().optional(),
  preferredCity: z.string().trim().max(100).optional(),
  transactionType: z.enum(["SALE", "RENT"]).optional(),
}).refine(
  (data) => data.budgetMin === undefined || data.budgetMax === undefined || data.budgetMin <= data.budgetMax,
  { message: "Minimum budget cannot exceed maximum budget", path: ["budgetMin"] },
);
