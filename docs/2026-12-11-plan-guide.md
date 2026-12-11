# Plan guide and marketing accessibility — December 11, 2026

Base main: `2b55b239c35847740d806d9edb9d1aab83bf4a85` (PR #48). Prior Cloudflare/source/production checks passed; backend publishing remains independently blocked by the missing production SUPABASE_ACCESS_TOKEN.

## Implementation

Adds a prominent service-desk-style guide to homepage pricing. Visitors choose first enquiries, follow-ups, connected tools or incoming calls. Native radio controls support keyboard selection. The guide explains the relevant existing plan, separates initial payment (first month plus setup) from renewals, and links to the matching plan card. Incoming calls lead to the separate receptionist quote instead of implying inclusion in a standard plan.

Displayed calculations read the existing card prices, avoiding a second independent JavaScript price list. Current totals are CAD 425/699/1075 initially and CAD 275/499/775 monthly before tax. Existing plan cards, prices, disclosures and genuine reviews were compared against main and are unchanged apart from anchor IDs. The guide explicitly does not confirm availability or activate services. It sends no requests and persists no visitor choices. Native plan links remain usable without JavaScript.

Fixes actual text contrast on solutions copy, dark-mode demo headings, calculator values, active/hover navigation and homepage section descriptions. The original CRO axe check now fails on violations using a settled reduced-motion layout. The new full-page regression checks all three marketing pages across 320/390/768/1440 widths in light and dark themes.

## Verification

- `npm run check`: 312 unit tests and syntax/type checks passed.
- New plan-guide browser test: keyboard selection, exact cost breakdowns, plan anchors, separate receptionist quote, no-JavaScript links, no horizontal overflow and 24 complete page/theme/width axe scans passed with zero reported violations.
- Screenshot review: desktop dark and mobile light plan guide inspected; CI preserves screenshots and marketing-accessibility.json.
- Existing CRO/customer-flow and operator browser checks passed locally. CI also retains source, account/onboarding, database, type, link and Lighthouse checks.
- Live verification compares brand-direction.css, usability.css and plan-guide.js exactly against the release, alongside existing account and service-page assets.

Automated axe coverage is not a certification of all accessibility requirements. This iteration sends no customer enquiries/emails and performs no real billing, calls or SMS. It does not redeploy the backend or prove inbox delivery.
