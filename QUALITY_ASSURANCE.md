# Quality assurance checklist

Use this checklist before considering a feature complete. Add tests where practical and keep this document updated as the product evolves.

## Authentication and access
- [ ] Authentication status messages clear when the user signs out.
- [ ] A user can register, sign in, and sign out.
- [ ] Unauthenticated visitors cannot access private financial records.
- [ ] User A cannot read, modify, or delete User B's transactions.
- [ ] Expired sessions are handled correctly.
- [ ] API keys and secrets are never exposed in browser code.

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

## Offline and synchronisation
- [ ] Manual entry works while connected.
- [ ] Unsynced entries remain available after a page refresh.
- [ ] UI distinguishes synced, locally saved, and pending transactions.
- [ ] Pending entries sync when connectivity returns.
- [ ] Retries do not create duplicates.
- [ ] Failed synchronisation is visible and recoverable.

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
- [ ] Opening the hamburger menu keeps the account and sign-out block visible above the mobile bottom navigation.
- [ ] Tapping outside the open sidebar closes it.
- [ ] Selecting a sidebar destination closes the mobile menu.

## Reliability and deployment
- [ ] App works on desktop and mobile browsers.
- [ ] Database errors are handled without losing user input.
- [ ] Loading, empty, and failure states are understandable.
- [ ] Production environment variables are configured correctly.
- [ ] Database backup and recovery procedures are documented.
- [ ] Free-tier usage and AI costs are monitored.
- [ ] Logs avoid exposing full bank alerts, tokens, or unnecessary personal financial data.
