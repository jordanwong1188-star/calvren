# Receptionist and enquiry release — December 11, 2026

Base: main `6f858405e815d4ef2a19719d5142f3ad0ac77d35` (PR #46).

## Implementation

Extends the homepage service-desk identity into contact and receptionist pages: forest-green heroes, cream enquiry cards, explicit next steps, responsive layouts and dark-mode treatments. Visitors can explore illustrative quote, appointment and human-handoff scenarios, then enter the correctly labelled receptionist quote journey. Switching enquiry types preserves customer-written text. Existing prices, genuine reviews, form provider and consent are preserved.

The examples do not call providers, make bookings or send messages. Appointment and escalation caveats remain explicit. With JavaScript disabled, the static example, quote link and native form remain usable; inactive controls remain hidden.

## Evidence

- Prior PR #46 release: live brand-direction.css, request-json.js, client-portal.js and onboarding.js compared byte-for-byte with main.
- `npm run check`: 307 tests passed, with syntax/type checks.
- `tests/cro-accessibility-check.mjs`: passed; contact axe report empty. Existing homepage report contains 11 color-contrast elements outside this release's scope.
- `tests/site-check.mjs`: source/customer-flow and operator UI checks passed after preserving the contact reduced-motion reveal target.
- New `tests/service-experience-browser-check.mjs`: keyboard scenarios, receptionist CTA, mode switching, preserved text, intercepted form submission, four widths (320/390/768/1440), light/dark axe checks scoped to changed interactions, no-JavaScript fallback. Runs in source-browser CI. Screenshots are CI artifacts.
- Production verification workflow now compares the two new assets exactly against the deployed commit, alongside account/onboarding assets.

## Remaining external blocker

Backend publishing is blocked by a missing GitHub production `SUPABASE_ACCESS_TOKEN`. Cloudflare success does not imply backend deployment. No credentials were created or changed. This release contains static assets and tests, not backend runtime changes. Inbox delivery, real Stripe billing and Retell calls were not exercised; test submissions are intercepted and isolated.

Next iteration: inspect this PR's merge and live verification results before further edits. Investigate the homepage contrast findings and remaining account/email reliability work without claiming provider success from mocks.
