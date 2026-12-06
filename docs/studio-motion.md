# Reference video: studio design and motion
- GSAP 3.13.0: local production asset; example panel transitions, with native animation fallback.
- Lenis 1.3.26: locally hosted, desktop homepage wheel smoothing only. Touch and reduced-motion users keep native scrolling; forms, menus and dialogs excluded.
- React Bits (Silk, animated lists) and 21st.dev: inspiration for the original CSS background and interactive example workspace. The current site is vanilla HTML, CSS and JS, so React components are not imported.
- Preserve existing hero video, demo, pricing, receptionist quotes, form handlers, analytics preferences, operator and client flows. No paid services or claims of real customer results.
- Build copies pinned browser distributions from npm, not a runtime CDN. Review local licenses in public/motion-notices.txt. Source previews work without the generated assets.
- Release check validates HTML, local library assets, mobile interactions, reduced-motion preference, and old search/theme features.
