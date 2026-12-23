# EstateFlow CRM

A professional real-estate CRM for managing property inventory, customers, property matching, transactions and multi-number WhatsApp communication.

## Technology

- Next.js 15 + React 19 + TypeScript
- PostgreSQL + Prisma ORM
- Zod for input validation
- Jest / Testing Library and Playwright
- GitHub Actions for continuous integration

## Getting started

1. Install Node.js 20.9+ and PostgreSQL.
2. Copy `.env.example` to `.env` and set `DATABASE_URL`.
3. Install dependencies with `npm install`.
4. Generate the Prisma client: `npm run db:generate`.
5. Create the database schema: `npm run db:migrate`.
6. Start the app: `npm run dev`.

## Initial domain model

The Prisma schema defines users and roles, property inventory, customers and their requirements, transactions, multiple WhatsApp business accounts, and outbound message logs.

## WhatsApp security

WhatsApp access tokens must be encrypted at rest before account-management endpoints are enabled. Never expose provider tokens to browser code or commit secrets. Production messaging also requires Meta app configuration, webhook verification, consent/opt-in handling and approved templates where required.

## Development status

The first commit establishes the application shell and core relational schema. Authentication, validated CRUD APIs, property matching, WhatsApp account management, webhook processing, and automated test coverage are the next implementation milestones.

## Android installation (PWA)

After deploying the app to an HTTPS domain:

1. Open the deployed URL in Google Chrome on Android.
2. Open Chrome's three-dot menu.
3. Choose **Install app** or **Add to Home screen**.
4. Confirm. EstateFlow appears on the Android home screen and opens in standalone mode.

The PWA includes an app manifest, custom SVG app icons, service-worker registration and an offline fallback. For security, authenticated CRM pages and API responses are deliberately not cached; offline mode displays a reconnect screen instead of exposing stale tenant data.

## Production deployment prerequisites

The repository is not a live hosted service. Before staff can use it on Android, deploy the Next.js application to an HTTPS host, provision PostgreSQL, configure environment secrets, run Prisma migrations, and finish authentication plus tenant-scoped CRM APIs. WhatsApp Cloud API credentials and Meta webhook configuration are also required for real message delivery.
