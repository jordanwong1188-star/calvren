# Calvren OS phase 1 — private client setup planning
Open /operator.html, authenticate with the existing operator token, then choose Open operations center. The existing dashboard remains the source of truth for client configuration and launch approval.
- Six industry templates; nine module choices, including explicitly planned future products.
- Five rules-based specialist roles: onboarding, workflow architecture, integration, QA and release. These are deterministic software, not independently running language-model agents.
- Dependency resolution, tier/scope mismatch flags, missing information, provider credential presence and test cases. Credential presence is not a passed test.
- Save drafts, record owner checks, copy a generic AI review brief (no client identity or entered text), archive or create revised scope. Scope is immutable per draft; checklists use optimistic concurrency. No customer messages, billing changes, calls, bookings or live activation.
- Stage an inactive synthetic demo in the existing JSON editor directly from a plan. This uses explicit services, timezone and industry questions; sample weekday hours and duration are flagged as synthetic, no contact details are copied, and booking/follow-ups are off. No save occurs until the operator separately chooses to save.
- Existing onboarding queue can populate business type, services, hours, channels and timezone; owner must confirm the tier and handoff.
- Table is service-role-only with RLS and explicit grants. No browser database credentials or local persistence. Authorization precedes DB access. Preview/catalogue remain useful even before queue migration.
- Deployment: apply the additive migration in the existing Calvren Supabase project after review. Build/deploy portable backend and Cloudflare frontend. Do not enable global live mode or provider charges. CI uses synthetic fixtures; production requires a real owner session.
- Next: durable execution and event ledger, bounded opt-in AI review, reusable provider adapters, integration testing, knowledge approval and client-visible modules. No new runtime dependency or paid service in phase 1.
