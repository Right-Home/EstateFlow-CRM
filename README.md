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
