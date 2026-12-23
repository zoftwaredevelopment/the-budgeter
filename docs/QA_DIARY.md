# The Budgeter — QA & Development Diary

A running engineering log of bugs, fixes, product decisions, and meaningful implementation work. Entries are written with enough technical context to support later engineering retrospectives and LinkedIn posts. Newest entries go at the bottom.

## 2026-12-19 — Authentication and CI stabilisation

### CI pipeline: lint and build failures
- **Symptoms:** GitHub Actions reported that all jobs had failed. The lint stage flagged a React state update inside an effect and an unused callback parameter. The build stage then failed during prerendering because Supabase environment variables were not available in CI.
- **Fixes:** Moved signed-out transaction clearing into the auth-state subscription callback; simplified the Supabase cookie callback signature; supplied non-secret, CI-only placeholder Supabase values to the build step.
- **Outcome:** The reported quality, install, lint, and build jobs passed in the verified run.
- **Content angle:** A deployment pipeline can fail for several independent reasons. Fixing the first visible error is not necessarily enough; CI needs the correct build-time environment without exposing production secrets.

### Supabase auth: normal signed-out state incorrectly shown as an error
- **Symptom:** The sign-in screen displayed Auth session missing! for a visitor who simply had no active session.
- **Root cause:** The initial auth check treated a missing user/session as an exceptional error.
- **Fix:** Changed the initial check to use supabase.auth.getSession() and read data.session?.user ?? null, so a normal signed-out state is handled as expected.
- **Outcome:** A visitor without a session can reach the sign-in screen without seeing a misleading error.
- **Content angle:** Distinguishing expected unauthenticated state from genuine authentication failure.

### Mobile dashboard metric cards cropped
- **Symptom:** Metric content was being clipped on narrow mobile screens.
- **Fix:** Adjusted the mobile grid to use a single flexible column, constrained card widths, and allowed long monetary values to wrap rather than overflow.
- **Outcome:** The metric cards have more resilient sizing on small screens.
- **Content angle:** Responsive design is not just shrinking desktop components; financial values and labels need deliberate overflow behaviour.

### Sign-out left a stale success message on the sign-in screen
- **Symptom:** After signing out, the user returned to the sign-in page but still saw Signed in successfully below the input fields.
- **Root cause:** The authentication notice was not cleared when the Supabase auth-state listener received a null session.
- **Fix:** In the onAuthStateChange callback, when there is no session, clear both the transaction state and the notice state.
- **Commit:** 23891068 — Clear stale auth notice when signing out.
- **Outcome:** The signed-in success notice is cleared as the app transitions to signed-out state.
- **Verification:** Code committed; user should verify on the next deployed build.
- **Content angle:** A small state-management bug can undermine trust even when the underlying authentication action succeeds.

## 2026-12-19 — Mobile navigation UX

### Hamburger menu overlapped by the fixed bottom navigation
- **Reported symptoms:** On mobile, the fixed bottom navigation bar sat above the sidebar account/sign-out block when the hamburger menu was open.
- **Root cause:** The mobile bottom navigation had a higher stacking order (z-index: 30) than the sidebar (z-index: 10).
- **Fix:** Raise the sidebar above the bottom navigation and add a full-screen, dimmed backdrop beneath the sidebar. Tapping the backdrop closes the menu. Selecting the SMS import item also closes the menu, matching the existing behaviour of the other sidebar destinations.
- **Additional layout protection:** Use the dynamic viewport height and safe-area-aware bottom padding for the sidebar.
- **Verification:** Code committed; verify on a narrow mobile viewport, including the account block and sign-out control.
- **Content angle:** Mobile navigation needs an intentional layer order, a dismissal target, and safe-area handling—not just a slide-in animation.

### Removed redundant “Workspace” breadcrumb
- **Reported issue:** The top navigation displayed “Workspace › [current page]”, although the app already has a clear sidebar and page context.
- **Decision:** Remove the generic “Workspace” label and breadcrumb separator; retain only the current page title beside the hamburger button.
- **Fix:** Simplified the top-header label in `src/app/page.tsx`.
- **Content angle:** Reducing interface noise by removing navigation labels that add no useful context.

### Toast notifications did not dismiss automatically
- **Reported symptom:** After a successful sign-in, the confirmation toast remained on screen until the user manually pressed its close (X) control.
- **Root cause:** The toast was only cleared by its explicit close button; there was no automatic dismissal lifecycle.
- **Fix:** Added a React effect that clears workspace toast notices after four seconds. The timer resets when the notice changes and is cleaned up when the component/effect changes, preventing an old timer from clearing a newer message. Inline sign-up/confirmation messages on the authentication form are deliberately excluded from this toast timer.
- **File:** `src/app/page.tsx`.
- **Verification:** Code committed; confirm the deployed sign-in toast disappears automatically after approximately four seconds.
- **Content angle:** Toasts should communicate briefly without requiring users to clean up the interface themselves; timer cleanup matters when notifications change quickly.


## 2026-12-19 — Product direction: conversational, multimodal transaction capture

- **Trigger:** Product discussion identified a weakness in SMS-based transaction extraction: bank alerts may identify an amount or merchant, but descriptions and categories are often incomplete or subjective. Merchant inference alone cannot reliably explain the user's actual spending.
- **Decision under consideration:** Make natural-language transaction capture a core experience from the beginning. Users should be able to type or dictate phrases such as “fuel 30000 today”, with an LLM interpreting intent, amount, currency, description, category, and date despite typos or different phrasings.
- **Input modes:** Text entry and speech-to-text dictation are the practical first step. Native keyboard dictation can provide speech transcription without requiring a custom speech-recognition system. A later voice-chat mode could support spoken follow-ups, corrections, and multiple transactions in one conversation.
- **SMS status:** Reconsider SMS as a primary MVP feature. It may be archived, deferred, or retained as a secondary import path; no final removal decision or code change has been made.
- **Architecture recommendation:** Do not let the LLM generate or execute arbitrary SQL. Have it return a schema-validated transaction draft (structured JSON), then let trusted application code validate it, resolve ambiguity, request confirmation where appropriate, and write through the existing authenticated Supabase transaction pipeline and RLS policies.
- **Important edge cases:** Support multiple transactions in one utterance; distinguish corrections from new transactions; ask concise follow-up questions when amount, transaction type, or date is ambiguous; never silently invent missing financial facts. Keep deterministic totals and database writes outside the model.
- **Implementation status:** Product direction discussed only. No code or schema changes made in this entry. Needs a revised MVP scope and interaction design before implementation.
- **Content angle:** Moving from rigid transaction forms and unreliable bank-alert descriptions to intent-based financial data capture; why AI should interpret natural language while deterministic application code remains responsible for validation and persistence.


## 2026-12-19 — Product specification revised for conversational capture

- **Decision:** Reframed natural-language transaction capture as the primary MVP experience. SMS extraction is deferred as an optional future adapter rather than the centre of transaction entry.
- **Product spec update:** `docs/PRODUCT_SPEC.md` now defines typed natural-language input, device keyboard dictation, structured transaction drafts, multi-transaction utterances, clarification/correction, review and confirmation, and a manual fallback.
- **Architecture update:** `docs/ARCHITECTURE.md` now separates untrusted AI interpretation from the canonical database model and trusted persistence service. The model proposes structured drafts; server-side validation and the authenticated transaction service own all writes. It also documents the future voice-chat phase and offline behaviour when AI is unavailable.
- **Safety and data integrity rules:** No model-generated SQL; no direct database write capability for the extraction model; no invented essential facts; category remains optional/editable; user identity is derived from the verified server session; financial totals remain deterministic.
- **Implementation status:** Documentation only. No application code, database schema, or deployment changed.
- **Commits:** Product spec `e7149fb`; architecture `c9a92aa`.
- **Verification:** Both documentation updates committed successfully. Runtime behaviour not applicable; implementation has not started.
- **Content angle:** Designing an AI-first interface without giving AI authority over financial records—separating interpretation, validation, user consent, and persistence.


## 2026-12-20 — First server-side Groq integration

- **Scope:** Added the first authenticated transaction-interpretation endpoint at `src/app/api/transactions/interpret/route.ts`.
- **Security:** The endpoint verifies the Supabase user with the server-side session before calling Groq. The Groq key is read only from `process.env.GROQ_API_KEY`; it is never sent to the browser. The endpoint does not write to the database and does not accept a user ID from the client.
- **Interpretation contract:** Requests are limited to 2,000 characters. Groq is asked for strict JSON Schema output containing intent, up to ten transaction drafts, and an optional clarification question. Amounts are decimal strings; the server validates amount format, NGN currency, transaction type, description/category lengths, and calendar dates before returning anything.
- **Failure handling:** Authentication, malformed input, missing configuration, provider rate limits, invalid provider output, and unexpected failures receive bounded user-facing errors. Provider response bodies and raw user messages are not logged or returned.
- **Provider choice:** Uses Groq's OpenAI-compatible HTTP endpoint directly, so no additional SDK dependency or package-lock change is required. Model: `openai/gpt-oss-20b`.
- **Persistence boundary:** This endpoint only proposes drafts. It does not save transactions; a later confirmation step must use the existing authenticated Supabase write path.
- **Verification:** GitHub source changes are being committed. Runtime request, lint, build, and live Groq verification remain pending.
- **Content angle:** How to add AI to a finance app without giving the model database access: authenticate first, request structured output, validate it in trusted code, and keep persistence behind explicit user confirmation.

## 2026-12-20 — Groq capture UI and authenticated batch persistence

- **User requirement:** Connect Groq to the actual Budgeter experience, allow confirmed drafts to be saved, and support historical transactions rather than only today's spending.
- **Interpretation UI:** Replaced the mock Ask Budgeter transaction-capture preview with natural-language capture. Users can describe one or multiple transactions in one message. The UI shows editable fields for type, amount, description, category, and date; it does not save model output automatically.
- **Confirmation endpoint:** Added `src/app/api/transactions/confirm/route.ts`. It verifies the Supabase session, accepts 1–10 reviewed drafts, validates required fields and dates, converts decimal strings to integer minor units without floating-point arithmetic, derives `user_id` from the authenticated session, and inserts through the user's RLS-protected Supabase client.
- **Historical records:** The review form preserves the date returned by interpretation and allows users to edit it before saving. Past dates are accepted, so users can enter historical records in natural language. Multi-entry messages are supported up to ten drafts per request. This is not yet a spreadsheet/CSV importer.
- **UX:** Added editable draft cards, clarification/error states, save/discard actions, and responsive styling. Existing manual transaction entry remains available as a fallback.
- **Security boundary:** Groq only interprets. The confirmation route independently validates all submitted values and never trusts a client-supplied user ID. No model response is written directly to the database.
- **Commits:** Confirmation API `b7643a0`; conversational UI `924b00a`; obsolete mock state cleanup `9de8bc9`; draft review styling `62d3baf`.
- **Verification:** Source changes committed. CI and Vercel deployment/runtime checks are pending. Live Groq parsing, authenticated save, RLS isolation, date edge cases, and mobile review flow have not yet been verified.
- **Next QA plan:** Build a human-written test corpus with natural phrasing, misspellings, shorthand, ambiguous dates, incomplete amounts, multiple transactions, corrections, and non-transaction messages. Verify both correct extraction and safe clarification; never count a plausible-looking guess as a pass.
- **Content angle:** Designing a safe AI-assisted financial data pipeline: language model proposes, the user approves, trusted server code validates, and row-level security scopes the write.


## 2026-12-20 — Budgie capture and financial insights UX separation

- **User feedback:** Transaction creation and asking questions about existing records were mixed together under “Ask Budgeter”. This caused transaction prompts to be rejected as non-transaction questions, while the app had no actual data-backed inference capability. Transaction rows also lacked a direct delete action.
- **UX decision:** Rename the assistant to **Budgie**. Move transaction creation into the Transactions page Add transaction dialog, with a two-option Manual / Budgie pill selector. Remember the last-used method in browser local storage so the dialog opens on the user’s preferred capture path. Keep Ask Budgie focused on analysis of existing records.
- **Insights implementation:** Add an authenticated, read-only endpoint. It retrieves records through the signed-in Supabase session/RLS, calculates totals and category/month summaries using integer minor units in application code, and sends those verified summaries plus a bounded recent-transaction sample to Groq for explanation. The model cannot execute SQL or write records. The endpoint limits its dataset to the latest 1,000 rows and the answer must not imply broader coverage.
- **Delete interaction:** Add a delete icon to each transaction row, with a confirmation prompt before the authenticated Supabase delete. Update the local list only after the database confirms deletion.
- **Verification:** The latest GitHub Actions quality run (run 62) passed both lint and production build. Vercel production deployment for commit `dd9b825` reached `READY`. Authenticated browser-level checks of Budgie responses, persistence, deletion, and account isolation remain pending.
- **Content angle:** Separating AI-assisted data entry from AI-powered analysis, while keeping deterministic financial calculations and user-scoped database access outside the language model.


## 2026-12-20 — UI build corrections and deployment verification

- **Build issue:** The first compactly authored capture-modal conditional had mismatched JSX fragment/conditional closures. GitHub lint and Vercel builds caught the parse error before the feature was considered ready.
- **Fix:** Rebuilt the modal using explicit, separately gated Manual and Budgie sections, making the conditional structure easier to read and maintain. Added layout spacing for both sections.
- **TypeScript compatibility:** The insights endpoint uses `BigInt()` constructors rather than BigInt literal syntax to remain compatible with the project TypeScript target (`ES2017`) while retaining exact integer arithmetic.
- **Prompt sizing:** Reduced the recent-transaction sample sent to Groq and bounded category summaries to keep the inference request more manageable under the free-tier token budget.
- **Verification:** GitHub Actions run 62 passed lint and build. Vercel production deployment for commit `dd9b8256` is `READY`. Live signed-in user testing remains the next step.
- **Content angle:** Catching problems at both lint and deployment-build stages, and designing a safe AI analytics endpoint around exact money arithmetic, bounded context, and authenticated data access.


## 2026-12-20 — Transaction dialog content clipped on small screens

- **User report:** When reviewing/confirming a transaction, the lower portion of the populated form was cut off and the dialog could not be scrolled to reach the remaining fields/actions.
- **Root cause:** The fixed full-screen backdrop used a centered grid layout, while the dialog had no maximum viewport height or internal overflow handling. On shorter viewports, content could exceed the visible area without a reliable scroll container.
- **Fix:** Changed the backdrop to a vertically scrollable flex container, constrained the dialog to the available dynamic viewport height, enabled momentum/contained scrolling, and accounted for top/bottom safe-area insets on mobile. Kept the dialog centred when its content fits and top-reachable when it does not.
- **Files:** `src/app/globals.css`.
- **Commit:** `3c9219b` — Make transaction dialog scroll on small screens.
- **Verification:** Source change committed. CI and production deployment checks pending; must verify on a short mobile viewport and confirm the bottom save/confirm action is reachable.
- **Content angle:** A form can be logically complete but unusable when its modal has no overflow strategy; mobile QA needs to test reachability of the final action, not just whether the modal opens.


## 2026-12-20 — Date values centred in transaction forms

- **User request:** Centre the date field in the transaction capture UI.
- **Fix:** Centred the displayed value in native date inputs for both the Manual transaction form and Budgie draft review, including WebKit date-edit rendering. The date field remains in its existing form-grid position; only its displayed date text is centred.
- **File:** `src/app/globals.css`.
- **Commit:** `9fb27cc` — Centre date values in transaction forms.
- **Verification:** CSS committed; visual verification in the deployed app and across iOS/browser date-control implementations is pending.
- **Content angle:** Small form-alignment details matter in transaction entry, especially when native controls render differently across browsers.


## 2026-12-20 — iOS date control overflow and focus zoom

- **User report:** On iPhone Safari, the date input in Budgie's review card extended beyond the card boundary. Focusing form controls caused the page/interface to zoom in and feel unstable.
- **Observed evidence:** The supplied screenshot shows the native date value/control extending past the card's right edge. Existing dialog and draft input styles used 13px text, below iOS Safari's 16px focus-zoom threshold.
- **Fix:** Constrained date controls and their grid/card parents with min/max widths and border-box sizing; applied WebKit date-value alignment rules while retaining the native date input. Raised transaction-dialog and draft form control text to 16px on mobile to prevent Safari's automatic focus zoom.
- **File:** `src/app/globals.css`.
- **Commit:** `2f927c5` — Stabilise transaction form controls on iOS.
- **Verification:** CSS committed. Actual iPhone Safari visual/touch verification and CI/Vercel deployment status are pending.
- **Content angle:** Native mobile form controls have browser-specific intrinsic sizing and focus behaviour; responsive QA must test real input interaction, not just static layout.


## 2026-12-20 — Budgie semantic transaction categorisation

- **User feedback:** Budgie was copying the transaction description into the category instead of classifying the transaction (for example, using “Fuel” as both description and category).
- **Decision:** Keep description and category as distinct concepts. Description records what happened; category classifies the spending/income.
- **Fix:** Updated the interpretation prompt with the app's existing category set and semantic examples (fuel/petrol/taxi -> Transport; groceries/restaurant -> Food & drink; rent -> Housing; electricity/internet/airtime -> Bills & utilities; medicine/clinic -> Health; salary/wages -> Salary). Explicitly instruct the model never to copy description into category. It should return null when meaning is too unclear, and use Other only when the transaction is clear but no specific category fits.
- **Validation:** Constrained the structured-output schema and server validation to the supported category values so the model cannot introduce arbitrary category labels.
- **Files:** `src/app/api/transactions/interpret/route.ts`, `docs/PRODUCT_SPEC.md`.
- **Commits:** API `bc51459`; product spec commit recorded separately.
- **Verification:** Source and documentation committed. CI, deployed Groq requests, and a human-written category QA set remain pending.
- **Content angle:** Separating extraction from classification in an AI finance workflow, and using a constrained taxonomy to turn free-form language into consistent, analysable records.


## 2026-12-20 — Historical spreadsheet import foundation

- **User request:** Allow a user to import an entire transaction spreadsheet retroactively, including Apple Numbers files.
- **Supported formats:** CSV, Excel XLSX, and Apple Numbers. The Numbers format requires a dedicated Python parser; it is not an XLSX file and cannot safely be read by a generic browser spreadsheet parser.
- **Parser:** Added authenticated Vercel Python function `api/parse_spreadsheet.py`. It verifies the Supabase access token with Supabase Auth, parses CSV with the standard library, XLSX with openpyxl, and Numbers with numbers-parser. It returns each sheet/table separately and caps parsing at 2,500 data rows per selected table and 4 MB per upload. The uploaded source file is not persisted.
- **Review UI:** Added `src/components/SpreadsheetImport.tsx` and an Import history action on the Transactions page. The user can choose a sheet/table, map date/description/amount and optional type/category columns, inspect a six-row preview, and confirm the import.
- **Persistence:** Added authenticated `src/app/api/transactions/import/route.ts`. It validates all rows, converts decimal major units to integer minor units, derives user identity from the verified session, inserts in batches of 100 through the RLS-protected client, and uses a stable per-file/table/row idempotency key to skip repeat imports.
- **Database:** Added `spreadsheet` to the transaction source constraint. The migration was applied to the connected Supabase project and verified by querying the live constraint definition.
- **Files:** `api/parse_spreadsheet.py`, `requirements.txt`, `src/components/SpreadsheetImport.tsx`, `src/app/api/transactions/import/route.ts`, `src/app/page.tsx`, `src/app/globals.css`, `supabase/migrations/20261220150000_add_spreadsheet_source.sql`, `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`.
- **Commits:** Parser `8998c8f`; Python dependencies `76a7de9`; parser fingerprint `c0102bd`; import API `783de3e`; DB migration file `e2a5015`; UI component `158e061`; page integration `e2704e7`; styles `4314894`; parser row-limit fix `d806fac`; Python dependency pin `a4697a9`.
- **Verification:** Supabase source constraint applied and live definition confirmed. Application CI/build, Vercel Python runtime packaging, actual CSV/XLSX/Numbers parsing, import preview, repeat-import idempotency, and iPhone UI remain unverified. Do not advertise the feature as production-ready until those checks pass.
- **Known first-version limitations:** 4 MB file cap; 2,500 data rows per table; amount/date/description and optional type/category mapping only; positive amounts default to expense if no type column is mapped; categories are preserved only when they match the current taxonomy, otherwise Other. No AI enrichment or per-row editing in this first implementation.
- **Content angle:** Supporting a proprietary Apple spreadsheet format alongside open formats by choosing a specialised parser, then keeping AI/file interpretation separate from authenticated, idempotent database writes.


### Spreadsheet import currency guard
- **Follow-up safety fix:** The first importer normalised common currency symbols and then persisted every amount as NGN. That could silently misstate foreign-currency rows.
- **Fix:** Explicitly skip rows marked with USD, GBP, EUR, or $, £, € symbols; only NGN-labelled or symbol-free values are eligible. The UI explains that this first importer is NGN-only.
- **File:** `src/components/SpreadsheetImport.tsx`.
- **Commits:** `f7d535d`, `5403792`, `eb99228` (final regex correction).
- **Verification:** Source updated; CI and deployed behaviour pending.

## 2026-12-21 — Pre-beta readiness review
- Added transaction editing to the production transaction list. Editing pre-fills the existing record, updates it through the authenticated Supabase client, and refreshes the local list after a successful save. The edit dialog stays in manual mode so it cannot accidentally start a new Budgie capture.
- Removed the unfinished SMS import destination and placeholder workflow from `main`. The SMS placeholder remains on `feature/ai-spreadsheet-import` alongside the spreadsheet-import work; neither is exposed in production.
- Removed the “All changes synced” sidebar indicator. The app has no offline queue or sync engine, and offline support is not a launch requirement.
- Verified the live Supabase `public.transactions` table has RLS enabled and four owner-scoped policies: SELECT, INSERT, UPDATE, and DELETE. The UPDATE policy includes both `USING` and `WITH CHECK`.
- Added a two-account RLS test plan to `QUALITY_ASSURANCE.md`, including direct Data API attempts to read, alter, delete, insert as another owner, and reassign `user_id`.
- Supabase Security Advisor currently reports leaked-password protection is disabled. This remains a pre-onboarding security setting to enable or explicitly resolve.
- The insights route currently caps its source query at 1,000 transactions. This is an application query limit, not a demonstrated Groq token limit; larger histories need a deliberate aggregation/chunking design and accuracy tests.
- Verification status: GitHub source changes committed. The cross-account RLS attack tests, transaction-edit browser QA, lint/build, and production deployment have not yet been run in this review.


## 2026-12-23 — Multi-currency transactions and Budgie conversion preview

- Created feature branch `feature/multi-currency` from the current `main` production commit. No production branch changes or database migrations are included.
- Reused the existing `transactions.currency` column. Transaction records retain their original currency rather than being converted into NGN at capture time.
- Added currency-aware manual transaction capture and editing, Budgie transaction interpretation/review, transaction display, and a transaction currency filter.
- Changed dashboard cash-flow and category calculations to operate within one currency at a time. Monthly summary cards are separated by currency; the cash-flow chart has a currency selector. No cross-currency arithmetic is performed without a conversion.
- Changed Budgie's analysis dataset to group records and aggregates by currency and explicitly prohibit mixing amounts from different currencies.
- Added a natural-language Budgie command (for example, “Convert 100 USD to NGN”) and a visible conversion panel using the latest available ExchangeRate-API reference rate. A confirmed conversion creates two linked ledger entries: an expense in the source currency and income in the destination currency. This is a bookkeeping record only; it does not initiate a bank transfer.
- Exchange rates are indicative reference rates, not guaranteed bank, card, remittance, or market execution rates. The provider's update timestamp is shown to the user.
- QA still required on the preview deployment: test each supported currency (NGN, USD, GBP, EUR, CAD, AUD, ZAR, GHS, KES), edit and delete, currency filters, Budgie parsing, per-currency dashboard totals, insights that mention multiple currencies, conversion quote, paired conversion entries, and mobile layout.
- Verify that the Vercel preview deployment is accessible to invited testers before sharing it. Do not merge until these checks pass.
