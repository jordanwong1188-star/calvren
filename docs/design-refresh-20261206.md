# Calvren design refresh — December 2026

The owner requested a more individual, professional and interactive website, while retaining the existing colour scheme. The supplied 45-second video highlights Lenis and React Bits as references for polished motion.

## Direction

Keep forest green `#183b31`, warm paper `#f6f5ee` and the existing accessible terracotta CTA `#ad461f`. Pair stronger sans-serif headlines with selective Instrument Serif accents. Use different layouts for different jobs: an interactive example in the opening, editorial service rows, a film beside the full demo, pricing comparisons and a named owner contact.

The homepage example changes between home services, real estate and professional firms. It is clearly illustrative, uses only local text, sends no messages and creates no bookings. Without JavaScript the default example remains readable and unavailable controls stay hidden. Native buttons support keyboard navigation; reduced motion cancels transitions. Pointer-following cursors, spotlights and magnetic hit targets are disabled on the refreshed pages, while the existing one-time reveals and navigation remain available.

## Research and choices

Reviewed on December 6, 2026:

- [Ruby](https://www.ruby.com/): customer-facing language and clear industry segmentation. Applied the emphasis on busy business owners and human contact; did not reuse its photos, statistics or claims.
- [Smith.ai](https://smith.ai/): distinguish the receptionist offer from other workflows, explain handoff and keep pricing easy to find. Calvren's separate custom-quote service remains intact.
- [Goodcall](https://www.goodcall.com/): show a concrete example of the service early. Calvren's example is original copy and markup, explicitly marked as a simulation.
- [Lenis](https://github.com/darkroomengineering/lenis): reviewed its README, native-scroll model and integration requirements. Kept the browser's native scrolling because this static site does not need a second scroll loop.
- [React Bits](https://github.com/DavidHDev/react-bits): reviewed text reveals, microinteractions and component approaches. Used it for interaction direction only. No React, WebGL backgrounds or third-party component source added.
- [Motion](https://github.com/motiondivision/motion): reviewed as an alternative for animation. The existing IntersectionObserver reveals plus a short native Web Animations transition cover the actual requirements without adding a framework.

All new UI code is original. No copied third-party assets or source require redistribution. No new paid services or runtime dependencies are introduced. Existing photos remain retired in accordance with the owner's earlier preference. The owner's existing overview video is preserved and placed beside the demo.

## Scope and validation

Marketing changes apply only to the homepage, contact and receptionist pages. Billing amounts, custom receptionist pricing, forms, auth, private workspaces and backend integration behavior are preserved. The named owner comes from the repository's existing business documentation; existing user-supplied ratings are retained without invented quotes.

The site-check browser suite covers industry switching, keyboard use, reduced motion and a no-JavaScript fallback, plus existing responsive navigation, demo and mocked form tests. The CRO check continues to verify CTA colour, enquiry routing and campaign attribution using the stable CTA identifier.

Validation completed: `npm run build:cloudflare` passed with all 278 tests; the source browser suite passed at 320, 375, 768 and 1440 pixels; the enquiry journey and campaign attribution passed. Axe reported zero WCAG A/AA violations on all three marketing pages in their stable reduced-motion state. Desktop, mobile and full-page screenshots were visually reviewed. Automated scans do not replace a full manual accessibility audit.
