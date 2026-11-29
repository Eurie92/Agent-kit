# UI slop checklist

Check changed screens, styles and components. The full design rules live in `skills/standards/ui-visual-design.md`; this list is the review side. Rule ids in brackets are the ones `tools/slop-scan.mjs` reports.

## Block
- **Broken at 375 px**: horizontal scroll, clipped text, overlapping elements (read the Tester's screenshots when they exist).
- **Contrast failures**: body text under 4.5:1, large text, icons, input borders or focus rings under 3:1 (WCAG 2.2 AA).
- **Missing labels**: icon-only buttons with no accessible name, inputs with no label, images with no alt text.
- **Fake content**: lorem ipsum, placeholder names, made-up stats or testimonials shipped as real.

## Fix or explain
- Purple or rainbow gradients, gradient text, decorative glass and blur, glow halos.
- Every section built as the same icon + heading + text card grid; rounded icon tiles above every heading; nested cards.
- The "big number, small label, stats row" hero; one colored word in every headline; an eyebrow label above every heading.
- One default font (often Inter) everywhere with no type scale; monospace as a "tech" costume.
- Gray text on colored backgrounds; cramped padding; skipped heading levels.
- Emoji icons; filler sparklines and progress rings; noise and grid overlays with no job.
- The same fade-up entrance on every section; motion that ignores `prefers-reduced-motion`.
- `transition: all` [ui-transition-all]; `ease-in` on entrances (use `ease-out`) [ui-ease-in]; `h-screen` on mobile (use `dvh` units) [ui-h-screen].

## Polish
- Spacing that is close to the scale but not on it; radii that almost match; shadows that could be one token.

## Design contract and finish gate
Before building new UI, write a short design contract in the spec (or `docs/DESIGN.md`), about ten fields, each one line:
1. Audience and the one job of the screen.
2. Tone in three words (for example: calm, precise, local).
3. Type: families, scale and the base size.
4. Color tokens: background, surface, text, muted text, accent, danger, focus ring; each pair checked for contrast.
5. Spacing scale and grid.
6. Radius and shadow tokens.
7. Motion: durations, easing, and what happens under `prefers-reduced-motion`.
8. Components reused from the project's library, and any new ones.
9. States every screen covers: empty, loading, error, success, offline.
10. One signature moment, or "none".

Finish gate, before the UI is called done. Each line gets `PASS` or `HOLD` (with the named item that blocks it):
- Built to the contract: tokens used, no stray values (Polish items count only if there are many).
- No Block items from this checklist; every Fix or explain item fixed or explained.
- All five states shown, with a screenshot of each saved and its path named.
- Keyboard and contrast checks from `skills/standards/accessibility.md` done.
Any `HOLD` means not done.

## Sources
github.com/pbakaus/impeccable; github.com/ibelick/ui-skills; github.com/emilkowalski/skills (motion); github.com/anthropics/skills (`frontend-design`); github.com/Nutlope/hallmark (levels); WCAG 2.2 (w3.org/TR/WCAG22).
