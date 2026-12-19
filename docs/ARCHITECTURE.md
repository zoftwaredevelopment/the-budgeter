# Architecture

## Initial stack

- **Web application:** Next.js App Router, TypeScript, Tailwind CSS.
- **Database and identity:** Supabase PostgreSQL and Supabase Auth.
- **Hosting:** Vercel.
- **AI:** server-side provider integration behind an internal adapter interface.
- **Offline capture:** browser-side persistent storage and an idempotent sync queue.

## High-level components

```text
Web UI
  ├── Authentication
  ├── Transaction capture and history
  ├── Dashboard and reports
  └── AI assistant
        │
        ▼
Next.js server routes / server actions
  ├── Authenticated transaction service
  ├── Financial calculation/query service
  ├── AI orchestration and provider adapter
  └── Ingestion orchestration
        │
        ├── Supabase PostgreSQL + RLS
        ├── AI provider (server-side only)
        └── Ingestion adapters
              ├── Manual
              ├── SMS
              ├── Gmail (planned)
              ├── Outlook (planned)
              └── Bank APIs (future)
```

## Canonical transaction model

All input methods must create or propose the same canonical transaction shape. Initial fields:

- `id`: stable transaction identifier.
- `user_id`: owning authenticated user.
- `type`: `income` or `expense`.
- `amount_minor`: integer amount in the currency's minor unit; avoid floating-point money arithmetic.
- `currency`: ISO currency code, initially NGN for the primary Nigerian use case.
- `occurred_at`: transaction date/time.
- `description`: human-readable transaction description.
- `category_id`: optional category reference.
- `source`: `manual`, `sms`, `email`, or `bank_api`.
- `source_reference`: optional provider message/alert identifier.
- `dedupe_key`: optional stable key used to prevent duplicate imports.
- `created_at` and `updated_at`.

Do not assume a notification's available balance is the transaction amount. Keep source-specific raw payloads separate from the canonical transaction, minimise retention, and never expose raw alerts unnecessarily.

## Shared ingestion pipeline

1. Receive an input through a source adapter.
2. Preserve source metadata and a traceable source reference.
3. Parse or extract a candidate transaction (AI may assist where appropriate).
4. Validate types, amount, currency, date, and required fields.
5. Normalise into the canonical transaction model.
6. Check idempotency and duplicate rules.
7. Ask the user to review uncertain extracted fields.
8. Persist through the authenticated transaction service.
9. Record processing status and recoverable errors.

Manual entry can skip AI extraction, but it still uses the same validation and persistence rules.

## Financial intelligence boundary

- SQL and deterministic application code perform totals, balances, comparisons, date grouping, and category aggregation.
- The AI layer receives computed results and only the relevant transaction context required for explanation.
- AI must not fabricate totals or access records outside the authenticated user's scope.
- Responses should identify limitations when records are sparse, incomplete, or ambiguous.
- The AI provider is replaceable; application logic must not depend on one vendor's SDK or response format.

## Offline-first behaviour

- Manual transaction capture writes to local persistent storage immediately.
- Each pending operation has a stable client-generated ID/idempotency key.
- UI distinguishes local/pending records from server-synchronised records.
- Sync retries safely when connectivity returns.
- Server writes are idempotent so retries cannot create duplicates.
- Conflicts and failures are visible and recoverable; never silently discard a user's input.

## Security baseline

- Use Supabase Auth for identity.
- Enable Row Level Security on every user-owned table.
- Derive user identity from the verified server session, never from a trusted client-supplied user ID.
- Keep service-role and AI secrets server-side.
- Validate all input at server boundaries.
- Restrict database queries by authenticated identity even when using server-side code.
- Avoid logging full bank alerts, OAuth tokens, or unnecessary financial details.

## Email ingestion direction

Email connectors should be provider-specific adapters that feed the shared ingestion pipeline. Start with Gmail OAuth, then add Outlook. Keep provider interfaces separate from transaction normalisation so Yahoo or other sources can be added later without redesigning core transaction storage.

Email monitoring must run in backend infrastructure and must not depend on the browser or phone being open. Plan for OAuth refresh, provider notifications/polling, retry handling, historical import consent, sender filtering, deduplication, and user disconnect/revocation.

## Cost and operations

- Start on free tiers where appropriate, while monitoring limits and inactivity policies.
- Track AI requests and token usage.
- Keep database queries efficient and paginated.
- Document backups and restore steps before relying on the product for important records.
- Keep a provider/cost note as the implementation evolves.

## Implementation sequence

1. Create a runnable Next.js + TypeScript + Tailwind scaffold.
2. Configure Supabase Auth and database schema with RLS.
3. Build the transaction domain model and manual capture flow.
4. Build transaction history and deterministic dashboard calculations.
5. Add offline queue and idempotent synchronisation.
6. Add AI financial intelligence using computed data.
7. Add SMS adapter and review workflow.
8. Add Gmail connector and background ingestion, then Outlook.