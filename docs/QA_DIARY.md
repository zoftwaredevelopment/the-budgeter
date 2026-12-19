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
