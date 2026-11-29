# Accessibility

## When it applies
Any UI a person uses: websites, web apps, mobile apps, documents and emails sent to users. The UI sheets (`ui-visual-design.md`, `web-production.md`) hold the basics; this sheet is the full check before a release, and the reference for the Tester and the Reviewer. Target: WCAG 2.2 level AA unless a contract or law names another.

## Standards
- **WCAG 2.2, level AA**: Meet every level A and AA success criterion. Why: it is the current W3C Recommendation (5 October 2023, updated 12 December 2024) and what most laws and contracts point to. WCAG 3.0 is still a Working Draft; do not target it. Source: https://www.w3.org/TR/WCAG22/
- **New in 2.2, checked by hand**: 2.4.11 Focus Not Obscured (Minimum, AA): a sticky header, cookie bar or chat bubble never fully hides the focused element. 2.5.7 Dragging Movements (AA): every drag has a single-pointer alternative (buttons, tap to pick). 2.5.8 Target Size (Minimum, AA): targets at least 24 by 24 CSS px, or spaced so a 24 px circle around each does not overlap another. 3.2.6 Consistent Help (A): help links sit in the same place on every page. 3.3.7 Redundant Entry (A): do not make users type the same data twice in one process; prefill or offer to reuse it. 3.3.8 Accessible Authentication (Minimum, AA): no memory or puzzle test to log in; allow paste and password managers, offer passkeys or email links. Why: these are the criteria most often missed, because older checklists predate them. Source: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- **4.1.1 Parsing is obsolete** in WCAG 2.2. Do not report HTML validation errors as accessibility failures unless they break a real criterion (name, role, value). Source: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- **Native HTML first (the first rule of ARIA)**: use `<button>`, `<a href>`, `<label>`, `<dialog>`, `<details>` and form controls before adding ARIA roles to `<div>`s. Why: native elements bring keyboard support and correct semantics for free; wrong ARIA is worse than none. Source: https://www.w3.org/TR/using-aria/
- **Custom widgets follow the ARIA Authoring Practices Guide**: tabs, menus, comboboxes, dialogs and carousels use the APG pattern's roles, states and keyboard keys. WAI-ARIA 1.2 is the current Recommendation (6 June 2023). Source: https://www.w3.org/WAI/ARIA/apg/ , https://www.w3.org/TR/wai-aria/
- **Automated scan plus manual check**: run axe-core (major version 4) on every changed page, and treat its "incomplete" results as manual checks, not passes. Deque states axe finds about 57% of WCAG issues on average, so a clean scan alone never means AA. Source: https://github.com/dequelabs/axe-core
- **Keyboard pass**: with the mouse unplugged, reach and use every control with Tab, Shift+Tab, Enter, Space, the arrow keys and Esc; focus is always visible (2.4.7), in a logical order (2.4.3), never trapped (2.1.2), and returns to a sensible place when a dialog closes. Source: https://www.w3.org/TR/WCAG22/#keyboard-accessible
- **Screen reader pass**: on one desktop pair (NVDA with Firefox or Chrome on Windows, or VoiceOver with Safari on macOS) and one mobile reader (VoiceOver on iOS or TalkBack on Android): every control has a name and role, images have useful alt text or are hidden as decoration, headings and landmarks outline the page, and status messages (form errors, toasts, cart updates) are announced (4.1.3). Source: https://www.w3.org/TR/WCAG22/#status-messages
- **Zoom and reflow**: content works at 200% text size (1.4.4) and at 320 CSS px wide without sideways scrolling (1.4.10). Source: https://www.w3.org/TR/WCAG22/#reflow
- **Contrast**: text 4.5:1 (large text 3:1); focus rings, input borders and icons that carry meaning 3:1 against what is next to them (1.4.11). Source: https://www.w3.org/TR/WCAG22/#contrast-minimum
- **Forms**: every input has a visible label tied to it; errors name the field and the fix in text, not only color (3.3.1, 3.3.3); `autocomplete` tokens on personal-data fields (1.3.5). Source: https://www.w3.org/TR/WCAG22/#input-assistance
- **Motion**: respect `prefers-reduced-motion`; anything that moves for more than 5 seconds can be paused (2.2.2); nothing flashes more than 3 times a second (2.3.1). Source: https://www.w3.org/TR/WCAG22/#pause-stop-hide
- **US federal work**: Section 508 still references WCAG 2.0 A and AA. Meeting 2.2 AA covers it. Source: https://www.section508.gov/manage/laws-and-policies/

## Reporting
- Each criterion checked gets a status word: `PASS`, `FAIL`, `NOT TESTED` (with the reason) or `NOT DETERMINED` (needs a person, e.g. whether alt text is useful or whether reading order makes sense).
- A tool's clean result covers only what the tool checks. Never report "WCAG 2.2 AA compliant" from an automated scan alone.
- Each failure names the criterion number, the page and element, what a user hits, and the fix direction.

## Rules worth keeping
- (none yet)
