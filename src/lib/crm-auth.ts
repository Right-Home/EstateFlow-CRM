import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { prisma } from "./prisma";
import { tokenHash } from "./crm-core";
export const SESSION_COOKIE = "estateflow_session";
const SESSION_AGE = 60 * 60 * 24 * 7;
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export async function openSession(userId: string, organizationId: string) {
  const token = randomBytes(32).toString("hex");
  await prisma.session.create({ data: {
    tokenHash: tokenHash(token), userId, organizationId, expiresAt: new Date(Date.now() + SESSION_AGE * 1000),
  } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_AGE });
}
export async function closeSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { tokenHash: tokenHash(token) } });
  jar.delete(SESSION_COOKIE);
}
export async function currentTenant() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new ApiError(401, "يرجى تسجيل الدخول");
  const session = await prisma.session.findUnique({ where: { tokenHash: tokenHash(token) } });
  if (!session || session.expiresAt <= new Date()) throw new ApiError(401, "انتهت الجلسة، سجل الدخول مجدداً");
  const membership = await prisma.membership.findFirst({
    where: { userId: session.userId, organizationId: session.organizationId, isActive: true, organization: { slug: "right-home", status: { in: ["TRIAL", "ACTIVE"] } } },
    select: { organizationId: true, userId: true, role: true, organization: { select: { name: true } }, user: { select: { name: true, email: true } } },
  });
  if (!membership) throw new ApiError(403, "الحساب غير نشط أو لا يملك صلاحية الوصول");
  return membership;
}
// Durable windowed limits, shared by serverless invocations. No passwords in keys.
export async function throttle(key: string, max: number) {
  const window = 15 * 60 * 1000;
  const bucket = Math.floor(Date.now() / window);
  const hashed = tokenHash(key + ":" + bucket);
  const value = await prisma.authThrottle.upsert({ where: { key: hashed }, create: { key: hashed, expiresAt: new Date((bucket + 1) * window) }, update: { attempts: { increment: 1 } } });
  if (value.attempts > max) throw new ApiError(429, "محاولات كثيرة، يرجى الانتظار 15 دقيقة");
  if (Math.random() < 0.02) {
    await prisma.authThrottle.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  }
}
