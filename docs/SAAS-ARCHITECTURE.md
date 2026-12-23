# Right Home internal architecture
The former multi-company concept has been superseded by a single private Right Home workspace. Organization tables remain for database compatibility and record scoping; the only authorized organization slug is right-home. Public signup is disabled; a server-only one-time bootstrap secret is required to create the owner. No subscription billing is exposed.

- Next.js App Router mobile-first Arabic UI, PWA manifest and network-only private record requests.
- PostgreSQL/Prisma for persistent records; first migration establishes the schema.
- Random session credentials, hashed server-side; HttpOnly, SameSite=Lax, Secure in production.
- Each API operation checks an active Right Home membership, and every business record is scoped to the verified organization. Owner/admin can manage user accounts, delete unlinked records and configure WhatsApp accounts.
- Serializable transactions protect inventory reservation/completion; transaction history is preserved and cancellation releases reservations.
- Customer consent required before initiating WhatsApp communication. Manual click-to-chat does not assert message delivery. Meta credentials are encrypted and excluded from responses. Direct messaging records acceptance rather than delivery.
- Password reset and delivery webhooks are future enhancements. Before customer data is entered, review hosting, backup, retention and internal access policies.
