# Calvren production integration verification

Last checked: December 4, 2026 (Pacific time).

This is a checkpoint, not a declaration that every integration is production-ready.
Existing receptionist custom quotes and website design were preserved. No subscriptions,
phone numbers, paid calls, charges, or customer-service activations were purchased or initiated.

## Verified work

| Integration | Evidence and result |
| --- | --- |
| Backend fixes | Commit `f6e4165c7fa56262b677ca27510cd82cad6cc792` fixes the operator callback-list route, catches asynchronous receptionist failures, and prevents public form flags from suppressing owner notification. The commit is an ancestor of current main. |
| Validation | At that fix, 272 tests passed and demo, Cloudflare and Supabase builds passed. Rolled-back database tests covered event idempotency, ordering, consent and disabled-client gates. |
| Deployment | The fix was deployed to the existing Supabase `calvren` function. December 4 inspection reports ACTIVE, version 59; callback route and Formspree fallback remain in the deployed bundle. |
| Resend | Existing calvren.ca domain verified after adding required DNS records. The controlled website form produced both a Delivered owner notification and a Delivered visitor acknowledgment; both also appeared in business Gmail. Synthetic website leads were archived without automation activation. |
| Sender configuration | `NOTIFICATION_FROM_EMAIL` is notifications@calvren.ca; `CALVREN_LEAD_NOTIFICATION_EMAIL` is calvrenautomation@gmail.com. No key values are documented here. |
| Supabase URLs | Site URL and `CALVREN_PUBLIC_URL` use https://calvren.ca. Exact /client and /client.html redirects were added while preserving existing pages.dev redirects. |
| Formspree | Existing form and archive enabled. Email action enabled for calvrenautomation@gmail.com. Controlled fallback submission was found in Spam, marked Not Spam, verified in Inbox, and its notification was received in business Gmail December 4. Formshield was left enabled. |
| Stripe | Existing live billing webhook is enabled with checkout, subscription, invoice and related events. It still targets the existing pages.dev proxy endpoint. No production secrets or prices were replaced. |
| Access protection | Prior live tests rejected unauthenticated private API access and unsigned Retell/Stripe webhooks. Database tables use RLS and private server access. December 4 security review shows intended RLS-with-no-public-policy informational findings. |

## Outstanding verification and authentication gates

- **Retell:** the business-account dashboard has not been verified signed in. The old authentication page expired with an error; a fresh dashboard navigation reaches mandatory SMS MFA enrollment. The owner must confirm the account is calvrenautomation@gmail.com and complete authentication. Do not enroll the previously selected personal account.
- **Retell secrets/webhooks:** `RETELL_API_KEY` and `RETELL_WEBHOOK_KEY` were absent at the last secrets inspection. Provider-side signing key, call event URL and custom tool setup remain pending authenticated access. Do not claim signed E2E verification or live receptionist readiness.
- **Formspree:** delivery after manual recovery is verified. Automatic delivery of a fresh fallback without spam classification remains unverified. A direct repeat request from the execution environment returned HTTP 403; no production sender setting was disabled to force fallback.
- **Customer authentication:** there is no Supabase Auth user for calvrenautomation@gmail.com as of December 4. Owner-controlled account creation, confirmation email delivery, sign-in, and scoped portal checks remain pending. Existing Auth SMTP uses smtp.gmail.com:465; Resend verification does not prove Auth SMTP delivery.
- **Operator dashboard:** public page loads and requires the existing private operator token. An authenticated live operator session still needs secure credential entry. Never expose or replace the token just for testing.
- **Stripe E2E:** connector exposes only the live Calvren account. A separate existing Stripe test/sandbox context is needed for a no-charge checkout/webhook/portal rehearsal. Do not swap test secrets into production or use a live card.
- **Password protection:** Supabase reports leaked-password protection disabled. Check existing-plan availability before changing it; no paid upgrade is authorized.
- **Current HTTP rechecks:** December 4 shell requests to calvren.ca returned 403/error 1010. These requests do not prove application route failure; earlier live endpoint checks and browser page loads succeeded.

## Continue safely

1. Finish Retell business-account authentication, then configure provider settings and transfer existing server credentials through secure entry only.
2. Verify signed synthetic Retell events without calls or customer activation; retain disabled service gates and custom-quote pricing.
3. Complete owner-controlled customer account creation and operator sign-in, then test authorized and unauthorized tenant access.
4. Rehearse billing only in an isolated test context. Preserve existing production billing data and keys.
5. Recheck automatic Formspree fallback classification and receipt. Keep the database as the source of truth and Resend as the primary delivery route.
