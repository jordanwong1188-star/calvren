# Account recovery and authentication reliability — December 11, 2026

Base main: `137a4627a391f0e855f79967148c20d5c73d76e6` (PR #47).

## Previous release verification

PR #47 merged after all exact-head checks passed. Cloudflare deployment, both production usability jobs, published-site browser checks, source browser suite, database, backend type check and site-quality checks passed. The live contact/receptionist HTML contains the new design, and service-experience.css/js match the release byte-for-byte. Backend publishing failed separately; the production SUPABASE_ACCESS_TOKEN remains unavailable. No backend redeployment is claimed.

## Customer-facing fixes

Authentication operations previously waited indefinitely and sign-out ignored returned SDK errors. A shared auth-request helper now bounds waiting to 20 seconds, rejects malformed results, preserves provider error codes and never automatically retries account writes. A timeout is explicitly uncertain: the underlying SDK operation may still finish, and an email request is not proof of delivery. Late completion cannot overwrite the settled request's timeout result.

Client login, signup, confirmation resend, password reset, legacy sign-in links, password changes, sign-out and session reads use the helper. Duplicate submits while a form is busy are ignored. Sign-in requires a reconciled user session before clearing the form or displaying success; signup requires a usable response. Failed sign-out stays on the account page with an actionable error. Onboarding uses the same bounded session reads and shows an access error for failed initialization.

No SDK upgrade, auth configuration, billing price, review, production data or provider secret was changed.

## Verification

- `npm run check`: 312 unit tests plus syntax/type checks passed.
- New unit coverage: malformed SDK responses, provider code preservation, network uncertainty, no automatic retry, stalled request and late success/rejection.
- `tests/auth-recovery-browser-check.mjs`: mocked SDK/API only. Tests timeout recovery, retained input, late completion, SMTP and rate limits, malformed signup, email-request acknowledgement, failed sign-out, and onboarding session timeout. Uses production helper with a shortened test timeout. Added to source-browser CI.
- Existing `tests/site-check.mjs`: account, checkout, enquiry, source and operator UI checks passed.
- Existing `tests/onboarding-client-browser-check.mjs`: guest/unpaid denial, validation, save/reload, approval and mobile passed.
- Exact live release comparison now includes auth-request.js alongside client-portal.js/onboarding.js.

Supabase reference checked: https://supabase.com/changelog.md, https://supabase.com/docs/reference/javascript/auth-signout and https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail. No relevant JavaScript breaking change was adopted; the pinned SDK remains unchanged.

## Remaining work and limits

Real inbox delivery, Stripe billing and Retell calls are not proven by isolated fixtures. Backend deployment remains credential-blocked. The homepage contrast follow-up identified `.solutions-intro > small`, `#savings-estimator > .section-heading > p`, and the homepage contact introduction paragraph in a reduced-motion audit; investigate these before the next visual release. Start any next iteration from actual main and current PR status.
