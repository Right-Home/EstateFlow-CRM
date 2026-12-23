import { MembershipRole } from "@prisma/client";
import { prisma } from "./prisma";

export type TenantContext = {
  organizationId: string;
  userId: string;
  role: MembershipRole;
};

/**
 * Resolve a tenant from a verified server-side identity.
 * userId must come from the authenticated session, never from request JSON.
 * organizationId may come from a route selector, but access is granted only
 * after checking an active membership in the database.
 */
export async function requireTenantContext(
  userId: string,
  organizationId: string,
): Promise<TenantContext> {
  if (!userId || !organizationId) {
    throw new Error("Authenticated user and organization are required");
  }

  const membership = await prisma.membership.findFirst({
    where: { userId, organizationId, isActive: true, organization: { status: { in: ["TRIAL", "ACTIVE"] } } },
    select: { organizationId: true, userId: true, role: true },
  });

  if (!membership) {
    throw new Error("Organization access denied");
  }

  return membership;
}

export function assertTenantRole(
  context: TenantContext,
  allowed: MembershipRole[],
): void {
  if (!allowed.includes(context.role)) {
    throw new Error("Insufficient organization permissions");
  }
}
