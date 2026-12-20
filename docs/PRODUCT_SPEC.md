# Product specification

## Product vision

The Budgeter is a personal finance product that makes recording money movements effortless and turns those records into useful financial understanding. It should feel faster and more capable than a spreadsheet, not like a spreadsheet wrapped in a web form.

## Core product promise

Help a person understand where their money goes, what is changing, and what they can reasonably do next.

**The Budgeter must remain useful even when AI, connectivity, and automated ingestion services are unavailable.**

## Product pillars

### 1. Conversational transaction capture

- Natural-language capture is the primary transaction-entry experience.
- Users can type naturally, including shorthand, typos, colloquial phrasing, and incomplete sentences.
- Example inputs include "fuel 30000 today", "spent 12k on lunch", and "got paid 450k from work".
- The AI interprets the user's intent and proposes one or more structured transaction drafts.
- Users can dictate through the device's existing speech-to-text keyboard capability; custom speech recognition is not required for the first release.
- A conventional manual form remains available as a fallback and for precise editing.
- The product must support corrections and follow-up context within an active draft (for example, "actually it was 35k").
- The AI must distinguish a correction to an existing draft from a new transaction.

### 2. Trustworthy transaction records

- Every input channel maps to the same canonical transaction representation.
- AI output is a proposed structured object, never executable SQL.
- The application validates all fields and owns all database writes.
- The user can inspect and edit the proposed transaction before it is saved.
- Uncertain or missing essential information must be clarified rather than invented.
- Financial calculations are deterministic and performed by SQL/application code.
- Multi-user isolation is enforced at the database layer.

### 3. Financial intelligence

- Explain spending patterns and changes over time.
- Surface recurring costs and unusual transactions.
- Answer natural-language questions using the user's own records through the Budgie assistant. Budgie receives user-scoped transaction data and deterministic application-computed summaries; it cannot execute SQL or write transactions.
- Help users evaluate affordability and realistic savings scenarios.
- Clearly separate calculated facts, inferences, and suggestions.
- Never invent missing transaction data or imply that incomplete records represent a complete financial picture.
- AI-generated explanations must be grounded in deterministic query results.

### 4. Flexible ingestion

- Conversational text, dictation, manual form entry, spreadsheet imports (.csv, .xlsx, and Apple Numbers .numbers), and future external sources feed one transaction pipeline.
- Spreadsheet imports support multiple sheets/tables, column mapping, a pre-import preview, historical dates, row validation, and repeat-file idempotency. Invalid rows are excluded rather than guessed. The initial import limit is 2,500 rows per selected table and 4 MB per file; larger histories must be split into multiple imports.
- SMS import is deferred from the first usable release. It may return as an optional import channel if user research demonstrates value; it is not the foundation of transaction capture.
- Email and future bank integrations remain possible adapters, not separate transaction systems.
- Imported records are validated, deduplicated where possible, and reviewed when uncertain.

## MVP scope

1. Registration, sign-in, and sign-out.
2. Conversational natural-language transaction capture returning structured drafts through the Budgie option in the Add transaction flow.
3. Device keyboard dictation as a speech-to-text input method.
4. Review, edit, confirm, and save flow for transaction drafts.
5. Multiple transactions from one input, with separate drafts.
6. Follow-up clarification and correction within the current capture interaction.
7. Manual transaction form as a reliable fallback.
8. Transaction list with edit/delete, search, and filters.
9. Dashboard with income, expenses, net movement, category summaries, and recent activity.
10. Ask Budgie for read-only analysis of existing transactions, with deterministic totals and clear dataset-coverage limits.
11. One-click-accessible transaction deletion with confirmation and authenticated row-level security.
12. Offline-capable manual capture and automatic sync.
13. Duplicate prevention and visible sync recovery.

## Later phases

- Full voice conversation with spoken responses and multi-turn interaction.
- SMS paste/import adapter, if validated by user need.
- Gmail monitoring, followed by Outlook; Yahoo can be evaluated later.
- Direct bank/open-banking integrations.
- More advanced recurring-payment detection and financial coaching.

## Not required for the first usable release

- Custom speech recognition or always-listening microphone behaviour.
- Direct bank API integrations.
- Automatic Gmail/Outlook/Yahoo monitoring.
- Complex investment, lending, or tax features.
- Multi-currency conversion unless explicitly designed and tested.
- AI-generated financial totals without deterministic backing calculations.

## Transaction interpretation rules

- Required facts for a saved transaction include transaction type, positive amount, currency, and transaction date.
- NGN is the default currency for the initial Nigerian use case, but the user must be able to correct it.
- Resolve relative dates such as "today" using the user's configured timezone and the current date supplied by the server.
- Convert major-unit amounts to integer minor units in trusted application code; never rely on floating-point arithmetic for persisted money.
- Description should reflect what the user actually said, with spelling normalised only when meaning is clear.
- Category is a helpful classification, not a fact. Budgie should infer it semantically from the transaction description and surrounding context using the app's supported categories (Housing, Food & drink, Transport, Shopping, Bills & utilities, Health, Salary, Other); it must not copy the description into the category. It may leave the category blank when meaning is unclear, and users can correct it.
- A merchant or payee must not be invented from a vague description.
- If an essential fact is missing or ambiguous, ask a concise clarification.
- If several transactions are mentioned, create separate drafts and preserve the association between each amount and description.
- A model's self-reported confidence is advisory only. The application must apply explicit validation and clarification rules.

## Confirmation and trust

- AI interpretation creates drafts; it does not silently write financial records.
- The initial experience should show a clear review card with amount, type, description, category, and date.
- Users can edit individual fields before confirming.
- High-confidence drafts may be presented as ready for one-tap confirmation, but are still visible to the user before persistence.
- Ambiguous drafts remain unsaved until clarified.
- Never claim a transaction was saved until the database confirms success.
- Keep a clear distinction between pending/offline records and server-synchronised records.

## Experience principles

- Make the common action obvious: tell Budgeter what happened.
- Do not make the user understand accounting terminology to use the app.
- Keep the capture surface conversational and uncluttered.
- Provide a visible manual fallback.
- Provide immediate feedback after local save and clear sync status.
- Make dashboards actionable, not decorative.
- Avoid judgemental language about spending.
- Treat data quality as visible: users should know when records are incomplete.
- Ask one useful clarification at a time rather than presenting a long form.

## Initial success criteria

- A user can describe a straightforward transaction in one short phrase and reach a reviewable draft in a few seconds.
- Common permutations, shorthand, and minor typos are interpreted without requiring a rigid syntax.
- The system correctly separates multiple transactions in one utterance.
- Ambiguous essential facts trigger clarification instead of fabricated values.
- A user can edit and confirm a draft, and the resulting record is stored through the authenticated transaction pipeline.
- Manual entry remains usable when AI or network access is unavailable.
- Dashboard totals reconcile exactly with transaction records.
- A user can ask a practical question and receive an answer based on computed data from their own account.
