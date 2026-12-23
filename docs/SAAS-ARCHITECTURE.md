# EstateFlow SaaS tenancy architecture

## Tenant boundary
An Organization is the tenant boundary. Users join organizations through Membership, with an organization-specific role. A user may belong to more than one organization. Every tenant-owned business record carries organizationId.

## Data isolation rules
- Resolve the signed-in user from a verified server-side session.
- Resolve organization access through an active Membership row.
- Scope every read, update, delete, search, export, and background job by organizationId.
- Never trust an organizationId supplied by the browser without membership verification.
- Use compound unique keys such as (organizationId, reference) for tenant-owned identifiers.
- For high-assurance deployments, add PostgreSQL row-level security as a second isolation layer and set tenant context transaction-locally.

## Roles
- OWNER: organization owner; subscription and billing administration.
- ADMIN: organization-wide configuration and team administration.
- MANAGER: operational oversight and team workflows.
- AGENT: assigned customers, inventory access and deal execution according to policy.

## Subscription limits
Subscription stores plan, billing status, seat limit, property limit and WhatsApp-number limit. Enforce these limits on the server in the same database transaction as resource creation. Do not rely on UI-only checks.

## WhatsApp
WhatsAppAccount belongs to exactly one organization. Store encrypted credentials only. Never return accessTokenEnc or decrypted tokens from API responses. Webhook callbacks must resolve the account using provider identifiers and verify Meta's signature before processing message status updates.

## Rollout plan
1. Authentication, invitations, organization creation and membership enforcement.
2. Tenant-scoped property/customer/transaction APIs and database migrations.
3. Subscription lifecycle and plan enforcement.
4. Tenant-specific WhatsApp account onboarding and message delivery webhooks.
5. E2E isolation tests with two organizations.
