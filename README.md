# The Budgeter

A personal finance app designed to make tracking money faster and more useful than a spreadsheet.

The Budgeter combines flexible transaction capture, multi-currency financial records, clear financial reporting, and AI-powered financial intelligence. Transactions retain their original currency; Budgie can analyse each currency separately and provide indicative currency conversions. Manual entry and Budgie transaction capture are available today. SMS, email, and bank integrations remain planned ingestion paths.

## Product principle

**The Budgeter must deliver meaningful financial intelligence even when every automated ingestion service is unavailable.**

Automation should make capture more convenient; it must not be a prerequisite for the product to be valuable.

## Planned MVP

- Secure account registration and sign-in.
- Fast, polished manual income and expense entry.
- Transaction history with search and filters.
- Dashboard with accurate income, expense, balance, and category summaries.
- AI-assisted financial questions and insights grounded in the user's own records.
- SMS alert import with review and correction before saving.
- Offline-capable manual capture with automatic synchronisation.
- Duplicate prevention and recoverable sync failures.

## Architecture direction

- Next.js App Router, TypeScript, and Tailwind CSS.
- Supabase for PostgreSQL, authentication, and row-level security.
- Vercel for application hosting.
- Server-side AI integration behind a provider-independent interface.
- SQL/application code performs all financial arithmetic; AI explains and contextualises computed results.
- Manual, SMS, email, and bank API inputs share a normalisation, validation, and deduplication pipeline.

See [Product specification](docs/PRODUCT_SPEC.md), [Architecture](docs/ARCHITECTURE.md), and [Quality assurance checklist](QUALITY_ASSURANCE.md).

## Development status

This repository contains the product foundation and implementation plan. The application scaffold and features will be added incrementally, with each stage kept runnable and testable.

## Local development

## Run locally

Requirements: Node.js 20.9 or newer and npm.

1. Clone this repository.
2. Run `npm install`.
3. Run `npm run dev`.
4. Open `http://localhost:3000`.

The current dashboard is an interactive UI prototype. Transactions are held in React state only and reset on refresh; Supabase authentication, durable storage, and synchronisation are the next implementation step. Copy `.env.example` to `.env.local` and fill in the Supabase Project URL and Publishable key from the Supabase dashboard. `.env.local` is ignored by Git. Never commit real credentials or `.env` files. The current dashboard is still a frontend preview; the next implementation step is connecting authentication and transaction CRUD to Supabase.
