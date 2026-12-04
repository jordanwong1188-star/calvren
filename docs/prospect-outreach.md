# Calvren approved-prospect sender (local, opt-in)
Separate from the existing research and customer-mail workflows. No sends happen during GitHub Actions or website deployment. No new paid service is required. Gmail API quotas and Google sending policies apply. Do not run until you have authorized the Calvren Gmail account and confirmed your provider permits the intended outreach.

## 1. Import and review
Download candidates.json from the prospect-research action, extract it locally, then run with Node 22:
```
node scripts/prospect-outreach.mjs prepare /path/to/candidates.json
node scripts/prospect-outreach.mjs preview
```
The queue is stored outside the repository at ~/.calvren-outreach/queue.json (or CALVREN_OUTREACH_DIR). Keep it private and backed up, along with attempts.ndjson and results.ndjson. Never upload those files or credentials to GitHub. The import adds candidates with score >=70 and at least four distinct evidence types; it does not harvest addresses or approve anyone.

Edit the private queue: confirm the source and recipient role, add the verified business email, personalize the subject/body, document consentBasis (express, existing-business-relationship, or conspicuous-publication) and consentEvidence, and set reviewedAt to the current ISO timestamp and approved to true only after reviewing that exact message. Existing relationships require a valid consentExpiresAt; public publication requires roleRelevant and noSolicitationRestrictionConfirmed both true, with evidence of the actual publication, role relevance and absence of restrictions. A high score does not establish consent. Approval expires after seven days and research after 30 days. If an address or message changes, re-review. Suppress opt-outs and bounces immediately; do not import existing contacted companies as new leads. Record historical contacted companies using suppress with their domain.

## 2. Configure securely
Create a Google Cloud project with Gmail API enabled and an OAuth desktop client. Configure the consent screen and authorize only calvrenautomation@gmail.com. Store GOOGLE_OUTREACH_CLIENT_ID, GOOGLE_OUTREACH_CLIENT_SECRET and CALVREN_OUTREACH_MAILING_ADDRESS in a private env file outside the repository. Run:

`node --env-file=/private/path/outreach.env scripts/prospect-outreach.mjs authorize-gmail`

Open the displayed Google authorization URL locally and sign in as calvrenautomation@gmail.com. The script uses a loopback callback with PKCE and stores the refresh token privately. It checks the signed-in email before every batch, and refuses any other account. OAuth apps in testing may need reauthorization when refresh tokens expire. Sender and reply-to are fixed to the Calvren Gmail address. Set CALVREN_OUTREACH_ENABLED=true only after testing. Never commit the token or private env file. Follow Google's policies and use a valid mailing address and monitored opt-out inbox.

## 3. Review opt-outs and run
Check the monitored mailbox and Gmail bounce/complaint messages, record every relevant suppression:
```
node scripts/prospect-outreach.mjs suppress recipient@example.org
node scripts/prospect-outreach.mjs suppress example.org
node scripts/prospect-outreach.mjs suppression-reviewed
node scripts/prospect-outreach.mjs preview
node --env-file=/private/path/outreach.env scripts/prospect-outreach.mjs send
```
Only record suppression-reviewed after actually checking. Send is blocked if this review is over 24 hours old. Use the same private queue and durable journal every run. The sender allows at most five attempts per Vancouver calendar day, one introduction per company domain or recipient, stops after provider errors, and never automatically retries uncertain sends. Check Gmail Sent and the private results journal before resolving an interrupted run. Do not delete the journal or clear a lock unless the original process has stopped and you have reconciled the provider outcome. API acceptance does not guarantee delivery. No follow-up is sent automatically.

## 4. Schedule
After a controlled test to an inbox you own (with a deliberately approved test record), schedule the send command above on a trusted always-on computer using Windows Task Scheduler (daily, e.g. 10:00 Pacific) or cron; set the repository as working directory and use absolute Node, script and env-file paths. Do not put secrets in the scheduler command. Keep the machine and private queue accessible only to you. This repository change does not install a schedule on your computer or enable sending; it is designed to fail closed. The daily opt-out review and per-lead approval are intentionally retained.

CASL references: https://crtc.gc.ca/eng/com500/guide.htm and https://crtc.gc.ca/eng/com500/faq500.htm. Verify legal requirements for your particular situation.
