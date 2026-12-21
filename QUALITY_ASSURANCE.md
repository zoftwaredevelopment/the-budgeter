# Quality assurance checklist

Use this checklist before considering a feature complete. Add tests where practical and keep this document updated as the product evolves.

## Authentication and access
- [ ] Authentication status messages clear when the user signs out.
- [ ] A user can register, sign in, and sign out.
- [ ] Unauthenticated visitors cannot access private financial records.
- [ ] User A cannot read, modify, or delete User B's transactions.
- [ ] Expired sessions are handled correctly.
- [ ] API keys and secrets are never exposed in browser code.

## Database security and RLS
- [ ] Confirm every table in an exposed schema has RLS enabled.
- [ ] Confirm every policy scopes rows to the authenticated owner; `TO authenticated` alone is not sufficient.
- [ ] Confirm UPDATE policies have both an owner check in `USING` and an owner check in `WITH CHECK`.
- [ ] Create two dedicated test accounts (User A and User B) and use only disposable test transactions.
- [ ] As User A, create a uniquely identifiable test transaction. Confirm User A can read, update, and delete it.
- [ ] As User B, try to read User A's transaction by its exact ID through the app and a direct Supabase Data API request. No row or financial data should be returned.
- [ ] As User B, try to update and delete User A's transaction by its exact ID. No row should change.
- [ ] As User B, try to insert a transaction with User A's `user_id`. The insert must be rejected.
- [ ] As User B, try to change User B's own transaction `user_id` to User A's ID. The update must be rejected.
- [ ] Without a session, confirm direct reads and writes to private transaction data are denied.
- [ ] Confirm protected API routes reject missing or invalid sessions and never trust a client-supplied `user_id`.
- [ ] Review views, RPC functions, triggers, Storage policies, grants, and server-side secrets for unintended access paths.
- [ ] Run Supabase Security Advisors and resolve or explicitly accept each finding before public onboarding.
- [ ] Delete the disposable test records and accounts after testing.

## Transaction capture and management
- [ ] Users can manually create income and expense entries.
- [ ] The input experience is fast, clear, mobile-friendly, and keyboard accessible.
- [ ] Users can edit and delete transactions.
- [ ] Amounts, dates, transaction types, and currencies are validated.
- [ ] Transactions persist after refreshing or signing in again.
- [ ] Duplicate submissions do not create duplicate transactions.
- [ ] Manual entry remains available when AI services are unavailable.

## Shared ingestion pipeline and SMS
- [ ] Manual, SMS, email, and future bank API inputs map to one canonical transaction model.
- [ ] Pasted bank SMS messages are parsed correctly.
- [ ] Amounts and transaction direction are extracted correctly.
- [ ] Dates, descriptions, and available bank details are interpreted correctly.
- [ ] Missing or ambiguous fields are clearly flagged.
- [ ] Users can correct extracted information before saving.
- [ ] Unsupported SMS formats fail gracefully.
- [ ] AI output is validated before reaching the database.
- [ ] The source and provider message reference are retained for traceability.
- [ ] Repeated imports are deduplicated.
- [ ] The same underlying transaction arriving through multiple channels is not double-counted where it can be identified.

## Dashboard and calculations
- [ ] The Transactions date filter applies This month, Last month, and All time correctly.
- [ ] The Transactions type filter applies Income, Expenses, and All types correctly.
- [ ] Cash-flow chart buckets are calculated from actual dated transactions, not repeated totals.
- [ ] Dashboard monthly income, expenses, net cash flow, and category totals include only transactions dated in the current month.
- [ ] Income totals match underlying records.
- [ ] Expense totals match underlying records.
- [ ] Balances are calculated correctly.
- [ ] Date filters use the intended date boundaries and timezone.
- [ ] Category breakdowns reconcile with transaction totals.
- [ ] Empty states and large transaction histories display correctly.
- [ ] Currency is displayed consistently and never silently mixed.

## AI assistant and financial intelligence
- [ ] Answers are grounded in the authenticated user's actual transaction records.
- [ ] AI cannot access another user's records.
- [ ] Arithmetic and financial aggregations are performed by application code or SQL.
- [ ] The assistant admits when data is insufficient.
- [ ] Provider failures do not break manual transaction entry or core tracking.
- [ ] The product offers meaningful financial intelligence even when all automatic ingestion is unavailable.
- [ ] Insights distinguish observed facts from suggestions.
- [ ] Spending patterns, unusual expenses, recurring costs, and trends can be surfaced.
- [ ] Natural-language questions are answered using computed, traceable financial data.
- [ ] Recommendations do not imply certainty when the available data is incomplete.

## Email integration
- [ ] Users can connect Gmail through official OAuth.
- [ ] Permissions are narrow and read-only where feasible.
- [ ] Users can identify or select relevant bank-alert senders.
- [ ] New bank emails are detected while the app is closed.
- [ ] Historical email import has a clear date range and user consent.
- [ ] Email source and provider message ID are stored for traceability.
- [ ] The same email is never imported twice.
- [ ] Different bank email formats are handled and tested.
- [ ] Uncertain or malformed alerts are surfaced for review.
- [ ] Users can disconnect a mailbox and revoke access.
- [ ] OAuth tokens are stored securely server-side, not in browser code.
- [ ] Monitoring and retries handle expired subscriptions, provider failures, and rate limits.
- [ ] First Bank can continue using SMS as a fallback.
- [ ] Email ingestion does not require the user to keep the app open.
- [ ] Gmail, Outlook, and any later Yahoo connector feed the same provider-independent ingestion pipeline.

## Mobile navigation and responsive layout
- [ ] Sign in, sign out, and account creation work on a real phone browser.
- [ ] The hamburger menu opens, closes on outside tap, and closes after selecting a destination.
- [ ] The account and sign-out controls remain reachable in the sidebar.
- [ ] Add, edit, and delete transactions work without clipped dialogs or inaccessible buttons.
- [ ] Budgie capture works with the on-screen keyboard and keyboard dictation.
- [ ] Transaction search, date filters, and type filters remain usable at phone width.
- [ ] Long descriptions and large NGN amounts do not cause horizontal page overflow.
- [ ] Loading, empty, error, and success messages are visible and do not cover important controls.
- [ ] Rotate the device and test both portrait and landscape where supported.

## Reliability and deployment
- [ ] App works on desktop and mobile browsers.
- [ ] Database errors are handled without losing user input.
- [ ] Loading, empty, and failure states are understandable.
- [ ] Production environment variables are configured correctly.
- [ ] Database backup and recovery procedures are documented.
- [ ] Free-tier usage and AI costs are monitored.
- [ ] Logs avoid exposing full bank alerts, tokens, or unnecessary personal financial data.
