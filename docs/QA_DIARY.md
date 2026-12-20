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
