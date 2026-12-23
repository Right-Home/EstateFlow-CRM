import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}
export function verifyPassword(password: string, saved: string): boolean {
  const [salt, digest, ...extra] = saved.split(":");
  if (!/^[a-f0-9]{32}$/.test(salt || "") || !/^[a-f0-9]{128}$/.test(digest || "") || extra.length) return false;
  return timingSafeEqual(Buffer.from(digest, "hex"), scryptSync(password, salt, 64));
}
export function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
export function phoneDigits(input: string): string | null {
  if (!/^[+0-9٠-٩ ()\-]+$/.test(input.trim())) return null;
  let digits = input.trim().replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/[^0-9]/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (/^01[0125]\d{8}$/.test(digits)) digits = "20" + digits.slice(1);
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}
export const LOCKING_STATUSES = ["RESERVED", "COMPLETED"] as const;
export function canChangeDeal(from: string, to: string): boolean {
  const transitions: Record<string, string[]> = {
    LEAD: ["LEAD", "NEGOTIATION", "RESERVED", "COMPLETED", "CANCELLED"],
    NEGOTIATION: ["NEGOTIATION", "RESERVED", "COMPLETED", "CANCELLED"],
    RESERVED: ["RESERVED", "COMPLETED", "CANCELLED"],
    COMPLETED: ["COMPLETED"],
    CANCELLED: ["CANCELLED"],
  };
  return transitions[from]?.includes(to) ?? false;
}
export function inventoryState(type: string, status: string) {
  if (status === "RESERVED") return "RESERVED" as const;
  if (status === "COMPLETED") return type === "SALE" ? "SOLD" as const : "RENTED" as const;
  return null;
}
export function confirmationText(customer: string, title: string, city: string, amount: string) {
  return `مرحباً ${customer}، وجدنا عقاراً يناسب طلبك: ${title} — ${city}. السعر: ${amount} جنيه مصري. هل ترغب في تحديد موعد للمعاينة؟`;
}
