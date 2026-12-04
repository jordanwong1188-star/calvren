# Calvren approved-prospect sender (local, opt-in)
Separate from the existing research and customer-mail workflows. No sends happen during GitHub Actions or website deployment. No new paid service is required, although existing Resend plan limits and charges apply. Do not run until you have verified your sender domain and confirmed your provider permits the intended outreach.

## 1. Import and review
Download candidates.json from the prospect-research action, extract it locally, then run with Node 22:
```
node scripts/prospect-outreach.mjs prepare /path/to/candidates.json
node scripts/prospect-outreach.mjs preview
```
The queue is stored outside the repository at ~/.calvren-outreach/queue.json (or CALVREN_OUTREACH_DIR). Keep it private and backed up, along with attempts.ndjson and results.ndjson. Never upload those files or credentials to GitHub. The import adds candidates with score >=70 and at least four distinct evidence types; it does not harvest addresses or approve anyone.

Edit the private queue: confirm the source and recipient role, add the verified business email, personalize the subject/body, document consentBasis (express, existing-business-relationship, or conspicuous-publication) and consentEvidence, and set reviewedAt to the current ISO timestamp and approved to true only after reviewing that exact message. Existing relationships require a valid consentExpiresAt; public publication requires roleRelevant and noSolicitationRestrictionConfirmed both true, with evidence of the actual publication, role relevance and absence of restrictions. A high score does not establish consent. Approval expires after seven days and research after 30 days. If an address or message changes, re-review. Suppress opt-outs and bounces immediately; do not import existing contacted companies as new leads. Record historical contacted companies using suppress with their domain.

## 2. Configure securely
Store a sending-only Resend key in a private env file OUTSIDE the repository, with CALVREN_OUTREACH_FROM set to a verified Calvren mailbox, CALVREN_OUTREACH_REPLY_TO to a monitored mailbox, CALVREN_OUTREACH_MAILING_ADDRESS to a valid business mailing address, and CALVREN_OUTREACH_ENABLED=true only after controlled testing. Do not commit these values. Sender name, site, address and reply-to-unsubscribe are appended automatically. Keep the address and unsubscribe mailbox valid for at least 60 days after a message. Follow provider terms. Do not send if the provider prohibits the recipient or outreach type.

## 3. Review opt-outs and run
Check the monitored mailbox and provider bounce/complaint dashboard, record every relevant suppression:
```
node scripts/prospect-outreach.mjs suppress recipient@example.org
node scripts/prospect-outreach.mjs suppress example.org
node scripts/prospect-outreach.mjs suppression-reviewed
node scripts/prospect-outreach.mjs preview
node --env-file=/private/path/outreach.env scripts/prospect-outreach.mjs send
```
Only record suppression-reviewed after actually checking. Send is blocked if this review is over 24 hours old. Use the same private queue and durable journal every run. The sender allows at most three attempts per Vancouver calendar day, one introduction per company domain or recipient, stops after provider errors, and never automatically retries uncertain sends. Check Resend and the private results journal before resolving an interrupted run. Do not delete the journal or clear a lock unless the original process has stopped and you have reconciled the provider outcome. API acceptance does not guarantee delivery. No follow-up is sent automatically.

## 4. Schedule
After a controlled test to an inbox you own (with a deliberately approved test record), schedule the send command above on a trusted always-on computer using Windows Task Scheduler (daily, e.g. 10:00 Pacific) or cron; set the repository as working directory and use absolute Node, script and env-file paths. Do not put secrets in the scheduler command. Keep the machine and private queue accessible only to you. This repository change does not install a schedule on your computer or enable sending; it is designed to fail closed. The daily opt-out review and per-lead approval are intentionally retained.

CASL references: https://crtc.gc.ca/eng/com500/guide.htm and https://crtc.gc.ca/eng/com500/faq500.htm. Verify legal requirements for your particular situation.
