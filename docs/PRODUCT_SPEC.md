# Product specification

## Product vision

The Budgeter is a personal finance product that makes recording money movements effortless and turns those records into useful financial understanding. It should feel faster and more capable than a spreadsheet, not like a spreadsheet wrapped in a web form.

## Core product promise

Help a person understand where their money goes, what is changing, and what they can reasonably do next.

**The Budgeter must deliver meaningful financial intelligence even when every automated ingestion service is unavailable.**

## Product pillars

### 1. Effortless transaction capture
- Manual entry is a first-class input method, not a temporary workaround.
- The interface should minimise typing with sensible defaults, fast category selection, recent payees/descriptions, and clear amount entry.
- Input should be comfortable on mobile and desktop, accessible by keyboard, and forgiving of mistakes.
- Users can edit or delete records and understand their transaction history.

### 2. Flexible ingestion
- Manual entry, pasted SMS alerts, connected email, and future bank APIs are input channels into one transaction pipeline.
- Every channel maps into a canonical transaction representation.
- Extracted data is validated and uncertain fields are shown for review before saving.
- Deduplication prevents repeated notifications and cross-channel duplicates where identifiable.

### 3. Financial intelligence
- Explain spending patterns and changes over time.
- Surface recurring costs and unusual transactions.
- Answer natural-language questions using the user's own records.
- Help users evaluate affordability and realistic savings scenarios.
- Clearly separate calculated facts, inferences, and suggestions.
- Never invent missing transaction data or imply that incomplete records represent a complete financial picture.

### 4. Trustworthy financial records
- Financial calculations are deterministic and performed by SQL/application code.
- AI receives only the minimum computed context needed to explain or reason about a question.
- Users can inspect the underlying transactions behind totals and insights.
- Multi-user isolation is enforced at the database layer.

## MVP scope

1. Registration, sign-in, and sign-out.
2. Manual income and expense entry.
3. Transaction list with edit/delete, search, and filters.
4. Dashboard with income, expenses, net movement, category summaries, and recent activity.
5. Basic AI assistant answering questions grounded in real transaction data.
6. Initial SMS paste/import flow with extraction preview and correction.
7. Offline-capable manual capture and automatic sync.
8. Duplicate prevention and visible sync recovery.

## Not required for the first usable release

- Direct bank API integrations.
- Automatic Gmail/Outlook/Yahoo monitoring.
- Complex investment, lending, or tax features.
- Multi-currency conversion unless explicitly designed and tested.
- AI-generated financial totals without deterministic backing calculations.

## Experience principles

- Make the common action obvious: record a transaction quickly.
- Do not make the user understand accounting terminology to use the app.
- Use progressive disclosure: keep quick entry simple while allowing optional details.
- Provide immediate feedback after local save and clear sync status.
- Make dashboards actionable, not decorative.
- Avoid judgemental language about spending.
- Treat data quality as visible: users should know when records are incomplete.

## Initial success criteria

- A user can record a normal transaction in a few seconds.
- The transaction is visible immediately and remains available offline until sync.
- Dashboard totals reconcile exactly with transaction records.
- A user can ask a practical question and receive an answer based on computed data from their own account.
- The product remains useful when SMS parsing and all other AI services are unavailable.