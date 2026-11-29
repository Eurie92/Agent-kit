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

## Sources
github.com/pbakaus/impeccable; github.com/ibelick/ui-skills; github.com/emilkowalski/skills (motion); github.com/anthropics/skills (`frontend-design`); github.com/Nutlope/hallmark (levels); WCAG 2.2 (w3.org/TR/WCAG22).
