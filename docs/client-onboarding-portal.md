> **Current production information:** Calvren runs at https://calvren.ca on Cloudflare Pages with Supabase Edge Functions. Standard monthly prices are Starter C$349, Growth C$499 and Pro C$775, with respective one-time setup fees of C$150, C$200 and C$300. Old figures and Netlify instructions below are historical; see [reliability guide](operational-reliability.md) for current setup.

# Calvren — Managed client onboarding

**Implementation status:** feature branch only. Do not merge/deploy before database migration, billing validation and browser tests.

## Client journey

1. Sign in to the Calvren client account by email, then open /payment.html.
2. Use authenticated Stripe Checkout. The server sets the Supabase user ID on Checkout and subscription metadata.
3. Stripe's signed webhook grants an active billing membership. Do not manually interpret redirect success as proof of payment.
4. The client opens /client.html and selects **Start or track onboarding**.
5. Complete the four-page questionnaire:
   - Business details and primary owner
   - Services, lead source, questions, office hours, booking rules
   - Calendar owner and human handoff (no credentials requested)
   - Review and confirm the limited onboarding acknowledgements
6. Save a draft or submit. Submissions cannot be overwritten by the customer unless Calvren reopens the record as needs_details.
7. View implementation milestones and any owner note at /onboarding.html.
8. Access automation activity after Calvren has linked an active live client configuration and tested providers.

## Test the sample in Cloudflare Pages (no payment or backend changes)

- Production remains **https://calvren.pages.dev** on the `main` branch.
- The isolated development branch is `feature/client-onboarding-portal-20261014` (draft PR #1).
- In Cloudflare Dashboard → Workers & Pages → Calvren → Deployments, locate a **Preview** deployment for that branch. Git-linked Cloudflare Pages supports automatic preview builds of non-production branches if branch controls allow them.
- If no deployment exists, go to Settings → Builds → Branch control; allow preview deployment for this branch (or all non-production branches). Confirm build command `npm run build:cloudflare`, build output `public`, and the repository source. Do not change the production branch or merge the PR.
- Click **Visit deployment** and append `/onboarding-preview.html` to the verified Cloudflare preview URL.
- Preview data stays in your browser's `sessionStorage`; no Supabase, Stripe, email, messaging or live customer records are changed. Use the **Restart sample** control to reset.
- The real paid-client `/onboarding.html` flow is not suitable for preview testing until its Supabase migration and authenticated client/server integration are explicitly approved and deployed.

## Owner operating procedure

1. Open /operator.html using your private operator token. Do not share it with clients.
2. Under **Client onboarding**, inspect the questionnaire and confirm the agreed written scope, allowed accounts, usage fees and service level.
3. Mark as **reviewing**; respond to questions or switch to **needs_details** to let the customer revise.
4. Arrange access outside the form using each provider's own account-sharing or authorized setup flows. Never ask for passwords, private service keys or billing logins in the questionnaire.
5. Create a demo configuration from your chosen service template. Verify business hours, weekday time preferences, handoff, follow-up, and STOP.
6. Assign dedicated Twilio number and configure Google Calendar sharing. Configure verified notification email; connect a consent-based lead form using the client intake key on the client's server.
7. Create a separate live client with a unique ID, mode=live and correct calendar/phone. Start inactive where appropriate. Verify the global live gate, real API calls, SMS sender and calendar events before accepting actual leads.
8. Select **building**, then **testing** in the owner queue.
9. Link the subscriber's billing membership to the verified *active live* client by entering that exact ID. The backend refuses demo or inactive configurations. Linking is one-to-one.
10. After written approval and a consenting end-to-end test, mark **live**. Only then tell the customer their automation is running.
11. Check provider charges and agreed support and usage limits each month.

## Deploy and activation checklist

- [ ] Complete a code review; test that the new checkout backend is ready with the *correct* CA$349 setup and CA$99 recurring Stripe prices.
- [ ] Confirm Supabase Auth redirect allowlist covers https://calvren.pages.dev/client (used by the sign-in emails).
- [ ] Ensure the Stripe webhook targets https://calvren.pages.dev/api/billing/webhook and the signed event is actually processed.
- [ ] Apply supabase/migrations/202610140003_calvren_onboarding.sql to the **Calvren** Supabase project only, after the billing membership migration.
- [ ] Verify RLS and grants: no anon/authenticated API access to calvren_onboarding; service access only.
- [ ] Run npm run check and npm run build:cloudflare, plus preview browser tests at mobile and desktop sizes.
- [ ] Test unpaid, expired, paid, unlinked, submitted, revision-needed and live states.
- [ ] Test the owner cannot link a demo client or the same live configuration to two subscriber identities.
- [ ] Verify no public website route or response exposes the operator token, provider secrets or private forms.
- [ ] Merge to main only after approval. Follow Cloudflare / Supabase deployment checks.
- [ ] Confirm marketing site, payment flow and existing client auth still work in production.

## Boundaries

Calvren's onboarding UI collects implementation information; it does not itself connect Google, verify a Twilio number, activate OpenAI or launch a customer automation. The operator performs the approved integration work. Booking, messaging and notification providers must be independently verified.

Questionnaire acknowledgements are **not** a substitute for service terms, a data processing agreement, a signed scope, SMS consent or the client's privacy notice.

Do not switch CALVREN_AUTOMATION_MODE to live for the first customer until every provider is properly configured and a real end-to-end test succeeds.

## Suggested customer welcome message (manual until email delivery is verified)

Subject: Welcome to Calvren — let's set up your automation

Welcome aboard. Your Calvren client workspace is ready.

Please sign in at https://calvren.pages.dev/client.html using the email associated with your subscription. Select **Start or track onboarding** and complete the guided business questionnaire. You can save your answers and return anytime.

After we review your details, we'll arrange a short setup call for account permissions, messaging and calendar integration. You can follow each implementation milestone in your portal. No passwords or API credentials should be entered in the onboarding questionnaire.

If you have questions, reply to this email or reach us at https://calvren.pages.dev/contact.html.

— The Calvren team


## Professional client communications & launch approval (October 2026 update)

### Automatic transactional emails from Calvren
- On confirmed paid Stripe subscription (signed webhook, plus a signed-in dashboard retry), send a branded **Welcome to Calvren — your next steps** email linking to `/onboarding.html`.
- On completed client onboarding, send **Your Calvren onboarding is received**, including the next steps and (if requested) a note that kickoff scheduling is still pending.
- After the operator finishes testing, fills in the written final workflow scope and sets **Awaiting approval**, send **Calvren — your workflow is ready for approval**. The link asks the client to sign in and review.
- All three are service notifications, not marketing. Resend's `Idempotency-Key` and database `*_email_sent_at` markers limit repeated delivery. Failed/unconfigured delivery is logged; it never grants or blocks client access. Retry is driven by a later eligible event, not an unbounded mail loop.
- Configure **RESEND_API_KEY** and **NOTIFICATION_FROM_EMAIL** in **Supabase → Edge Functions → Secrets**. The FROM sender must be a verified domain identity, e.g. `Calvren <hello@YOUR-VERIFIED-DOMAIN>`. Do **not** paste API keys into GitHub or client forms. Validate with a controlled paid test; until sender/domain is verified, emails are best effort and must not be described as confirmed deliveries.

### Optional kickoff call
- During Connections & handoff the client can check **Request a 20-minute kickoff call** and provide preferred days/times.
- This appears in the operator review queue; the client receives an acknowledgement in the onboarding email.
- **No calendar event is automatically booked.** The owner confirms a suitable time, uses the normal calendar invitation process and completes approved integrations in the call. A booking integration can be added later if the owner supplies a verified scheduling URL.
- Never request calendars, Google passwords, Twilio credentials or OAuth authorization tokens through the text form.

### Explicit, version-specific client launch approval
1. Owner reviews intake, implements services and tests real messaging, booking, consent handling and escalation paths.
2. Owner enters a **Final workflow scope** describing the exact services, lead sources, booking restrictions, escalation, SMS/consent handling and exclusions.
3. Set status to **Awaiting approval**, which sends the client an email when delivery is configured.
4. Client opens `/onboarding.html`, reads the exact scope, checks the authorization statement and confirms. The API records `scope_approved_at` and copies `approved_scope`.
5. Operator then links the correct active live business and marks status **Live**. The API **refuses Live** if it is not currently Approved, the scope changed since approval, or the live business is not linked.
6. Changing scope clears the previous approval and requires reapproval. The original questionnaire acknowledgement is not itself launch permission. Contractual service terms and a signed DPA, where required, remain separate.

### Future customer setup video
- A styled **Video guide coming soon** section appears above the form.
- This is intentional: no broken embeds or fake playable controls. Replace it with the owner's actual published instructional video once the secure player/URL is provided.

### Production go/no-go
- The onboarding migration `202610150105_calvren_onboarding_approval.sql` must be applied before publishing the updated backend.
- Deploy the generated Edge Function with the added `server/customer-email.mts` module and the latest `server/router.mts`.
- Confirm Cloudflare Pages publishes from `main`; exercise the live email magic link, non-test Stripe payment in a controlled environment, saved questionnaire, kickoff capture, confirmation email, operator approval email, explicit sign-off and live launch gate.
- If Resend sender verification or delivery fails, do not advertise emails as operational until you see a successful provider response.

For Calvren-branded signup and login emails, set Supabase Auth templates using [customer email templates](customer-email-templates.md). Customer contact and feedback acknowledgements are now implemented as best-effort transactional messages through Resend after private storage succeeds.
