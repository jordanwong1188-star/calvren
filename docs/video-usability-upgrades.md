# Video usability checklist (6 December 2026)
Original video: 20 website features. This branch preserves the existing branding, pricing, authentication and integrations.

| # | Feature | Implementation |
|---|---|---|
| 1 | Site search | Native modal with public section and FAQ index, keyboard shortcut and campaign links |
| 2 | Dark mode toggle | Optional public theme; preference stored in browser |
| 3 | Contact button | Existing marketing header CTA and footer contact links retained |
| 4 | Loading animations | Existing motion and submission state; busy spinner added |
| 5 | Sticky headers | Existing sticky navigation retained |
| 6 | Cookie banner | Privacy choices, no new analytics cookies; anonymous counters can be disabled |
| 7 | Hover states | Existing motion and new controls' hover/focus styles |
| 8 | Progress bars | Existing marketing reading progress and onboarding progress retained |
| 9 | Password toggle | Client password and admin/operator token visibility controls |
| 10 | Mobile menus | Existing responsive marketing menu reused for client/payment |
| 11 | Copy buttons | Existing demo copy plus footer email copy |
| 12 | FAQ sections | Existing answers indexed, individually linkable |
| 13 | Back to top | Existing motion control, added to privacy and thanks |
| 14 | Confirm modals | Existing native confirmation for permanent inbox deletion; no unnecessary confirmation of routine actions |
| 15 | Updated dates | Privacy revision date and existing dynamic footer year |
| 16 | Print stylesheet | Remove navigation/motion and simplify public print layout |
| 17 | Skip to content | Existing links plus missing main landmark enhancements |
| 18 | UTM tracking | Existing bounded query-only attribution retained; search links preserve campaign tags |
| 19 | Error state | Existing validation and failure messages plus focus after failed enquiry |
| 20 | Success state | Existing confirmed submission redirect; more general thank-you wording |

Before merge: run npm run check and existing browser checks, visually inspect search and dark mode on narrow and wide screens, check password controls, privacy opt-out, printing and contact submission with a test backend. No new external dependencies or paid services. No live deployment is asserted.
