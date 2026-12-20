# Architecture

## Initial stack

- **Web application:** Next.js App Router, TypeScript, Tailwind CSS.
- **Database and identity:** Supabase PostgreSQL and Supabase Auth.
- **Hosting:** Vercel.
- **AI:** server-side provider integration behind an internal adapter interface.
- **Offline capture:** browser-side persistent storage and an idempotent sync queue.
- **Speech input (initial):** device/browser speech-to-text through the user's keyboard dictation; no custom speech service required.

## High-level components

```text
Web UI
  ├── Authentication
  ├── Conversational capture surface
  │     ├── Text input
  │     ├── Device dictation (speech-to-text)
  │     ├── Draft review / correction
  │     └── Manual form fallback
  ├── Transaction history
  ├── Dashboard and reports
  └── Financial assistant
        │
        ▼
Next.js server routes / server actions
  ├── Authenticated transaction service
  ├── Financial calculation/query service
  ├── AI orchestration and provider adapter
  │     └── Structured transaction interpretation
  └── Ingestion adapters
        ├── Spreadsheet parser (CSV / XLSX / Numbers)
        └── Future external source adapters
        │
        ├── Supabase PostgreSQL + RLS
        ├── AI provider (server-side only)
        └── Optional source adapters
              ├── SMS (deferred)
              ├── Gmail (planned)
              ├── Outlook (planned)
              └── Bank APIs (future)
```

## Canonical transaction model

All input methods must create or propose the same canonical transaction shape. Current database fields include:

- `id`: stable transaction identifier.
- `user_id`: owning authenticated user.
- `transaction_type`: `income` or `expense`.
- `amount_minor`: positive integer amount in the currency's minor unit; avoid floating-point money arithmetic.
- `currency`: ISO currency code, initially NGN for the primary Nigerian use case.
- `occurred_on`: transaction date.
- `description`: human-readable transaction description.
- `category`: optional category label.
- `source`: `manual`, `sms`, `email`, or `bank_api`.
- `source_reference`: optional provider message/alert identifier.
- `dedupe_key`: optional stable key used to prevent duplicate imports.
- `created_at` and `updated_at`.

The AI draft contract is not the database row. It is an untrusted proposal containing an intent, one or more transaction candidates, and any clarification requirements. Trusted application code validates and maps an approved candidate into the canonical database fields. The authenticated server derives `user_id`; the model and client must never choose it.

## Conversational transaction interpretation

1. The client sends the user's text and only the minimum relevant conversation context to an authenticated server endpoint.
2. The server supplies authoritative context such as current date, configured timezone, and default currency.
3. The AI provider adapter requests schema-constrained structured output. The model interprets intent and proposes transaction drafts; it does not generate SQL, access Supabase directly, or execute tools that write financial records.
4. The server validates the response against a strict runtime schema and business rules.
5. The server rejects malformed values, unsupported currencies, non-positive amounts, invalid dates, and unexpected fields.
6. If essential facts are missing or ambiguous, return a concise clarification request and do not persist a transaction.
7. Otherwise return reviewable draft(s) to the client. Multiple transactions in one utterance remain separate drafts.
8. The user can edit, correct, or confirm each draft.
9. Only after confirmation does the authenticated transaction service persist the transaction using the verified session and existing RLS-protected database access.
10. Return a success state only after persistence is confirmed.

### Draft contract principles

- Include an explicit intent such as `create_transaction`, `clarify`, or `not_a_transaction`.
- Represent each candidate with transaction type, amount in a clearly defined major-unit representation or exact decimal string, currency, description, optional category, and date.
- Prefer exact decimal strings at the model boundary, then convert to integer minor units in trusted application code. Never parse financial amounts through binary floating-point arithmetic.
- Include missing/ambiguous fields and a user-facing clarification question when needed.
- Treat model confidence as advisory; enforce deterministic validation and clarification rules in application code.
- Do not infer an amount, date, payee, or transaction purpose that the user did not provide or that cannot safely be resolved from context.
- Category is optional and editable. It is a classification suggestion, not a required fact.
- Preserve enough short-lived conversation context to understand corrections to the active draft. Do not treat a correction as a new transaction.
- Bound context length and avoid sending unrelated transaction history to the extraction model.

## Spreadsheet import pipeline

1. The signed-in client uploads a CSV, XLSX, or Apple Numbers file to an authenticated parser endpoint. The parser verifies the Supabase access token against Supabase Auth before reading the file.
2. CSV is parsed with Python's standard library, XLSX with openpyxl, and Numbers with numbers-parser. Numbers documents can contain multiple sheets and tables; the parser returns each table separately so the user can select the relevant one.
3. The client maps date, description, amount, and optional type/category columns, validates rows, and shows a preview before the user confirms.
4. The authenticated Next.js import route validates every proposed row, converts exact decimal amounts to integer minor units, derives user_id from the server session, and inserts in batches under RLS.
5. Each row receives an idempotency key derived from the user, file SHA-256, selected table, and source row index. Re-importing the same file/table skips rows already imported.
6. The original upload is not stored. The parser currently accepts files up to 4 MB and tables up to 2,500 data rows per import. Larger tables must be split. The first version uses mapped source categories only when they match the app taxonomy; unknown/unmapped categories become Other.

## Shared transaction pipeline

1. Receive user input or an external source event.
2. Interpret or extract a candidate transaction.
3. Validate types, amount, currency, date, and required fields.
4. Normalise into the canonical transaction model.
5. Check idempotency and duplicate rules where applicable.
6. Present uncertain or AI-generated fields for user review.
7. Persist through the authenticated transaction service.
8. Record processing status and recoverable errors without logging unnecessary financial text.

Manual form entry can skip AI interpretation, but it still uses the same validation and persistence rules. Future SMS, email, and bank adapters can reuse the same canonicalisation and persistence pipeline.

## Financial intelligence boundary

- SQL and deterministic application code perform totals, balances, comparisons, date grouping, and category aggregation.
- The AI layer receives computed results and only the relevant transaction context required for explanation.
- AI must not fabricate totals or access records outside the authenticated user's scope.
- Responses should identify limitations when records are sparse, incomplete, or ambiguous.
- The AI provider is replaceable; application logic must not depend on one vendor's SDK or response format.
- Transaction interpretation and financial question-answering are separate AI tasks with separate schemas, permissions, and validation.

## Offline-first behaviour

- Manual transaction capture writes to local persistent storage immediately.
- AI interpretation requires network access in the initial implementation. When offline, offer the manual form and queue the resulting transaction locally.
- Each pending operation has a stable client-generated ID/idempotency key.
- UI distinguishes local/pending records from server-synchronised records.
- Sync retries safely when connectivity returns.
- Server writes are idempotent so retries cannot create duplicates.
- Conflicts and failures are visible and recoverable; never silently discard a user's input.

## Security baseline

- Use Supabase Auth for identity.
- Enable Row Level Security on every user-owned table.
- Derive user identity from the verified server session, never from a trusted client-supplied user ID or model output.
- Keep service-role and AI secrets server-side.
- Validate all input at server boundaries, including model output.
- Restrict database queries by authenticated identity even when using server-side code.
- The extraction model has no direct database credentials or write capability.
- Avoid logging full user utterances or unnecessary financial details; define retention for conversation context before launch.

## Future voice conversation

Full voice chat is a later phase, distinct from keyboard dictation. It will require explicit microphone permission, speech input, spoken responses, interruption/turn handling, and safe confirmation for financial writes. It should reuse the same transaction draft contract and authenticated persistence service; voice must not create a separate write path.

## Email ingestion direction

Email connectors should be provider-specific adapters that feed the shared transaction pipeline. Start with Gmail OAuth, then add Outlook. Keep provider interfaces separate from transaction normalisation so Yahoo or other sources can be added later without redesigning core transaction storage.

Email monitoring must run in backend infrastructure and must not depend on the browser or phone being open. Plan for OAuth refresh, provider notifications/polling, retry handling, historical import consent, sender filtering, deduplication, and user disconnect/revocation.

## Cost and operations

- Start on free tiers where appropriate, while monitoring limits and inactivity policies.
- Track AI requests and token usage.
- Keep database queries efficient and paginated.
- Document backups and restore steps before relying on the product for important records.
- Keep a provider/cost note as the implementation evolves.
- Keep extraction prompts concise and send only the context needed for the current capture.

## Implementation sequence

1. Keep the existing authentication, transaction schema, and manual CRUD working.
2. Define and test the structured transaction draft schema and interpretation rules.
3. Implement a server-side AI provider adapter and authenticated interpretation endpoint; do not expose provider keys to the browser.
4. Build the conversational capture UI and review/edit/confirm flow.
5. Add multi-transaction parsing, clarification, and correction handling.
6. Keep manual form entry as the offline and AI-unavailable fallback.
7. Add deterministic financial queries and grounded AI explanations.
8. Re-evaluate SMS as an optional adapter based on user value; add Gmail/Outlook only after the core experience is reliable.
