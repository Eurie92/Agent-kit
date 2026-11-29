---
name: standards
description: Library of proven standards per field (design, security, accessibility, payments, etc.) to cite in specs. Use before design or build work, when writing a spec, or when the user names a standard that was missed.
---

# Standards

"Do it well" is not a standard. For non-trivial work (`feature`, `kickoff`, high-stakes changes), before design or build, name every field the work touches (not only software) and apply its proven standards. Cite them in the spec's "Standards applied" section with sources.

## Index

| Field | Sheet | Status |
|---|---|---|
| Software delivery | `software-delivery.md` | written |
| UI visual design (tokens, type, color, spacing, components, motion, what to avoid) | `ui-visual-design.md` | written |
| Web production (responsive, performance, SEO, finishing, launch checks) | `web-production.md` | written |
| Product quality (forms, state, backend security, payments, support) | `product-quality.md` | written |
| Web security (webhook signatures, OAuth/PKCE, secrets, rate limits, SSRF, ASVS, logging) | `web-security.md` | written |
| AI agent security (prompt injection, excessive agency, approvals, identity, credential isolation, exfiltration, audit, kill switch, multi-agent design) | `ai-agent-security.md` | written |
| Accessibility (WCAG 2.2 AA, new 2.2 criteria, ARIA, axe plus manual keyboard and screen-reader passes, reporting) | `accessibility.md` | written |
| Payments (card data off your servers, PCI DSS 4.0.1 and SAQ A, idempotency, webhook inbox, state machine, reconciliation) | `payments.md` | written |
| Privacy and data protection (RA 10173 and NPC circulars, GDPR, minimization, retention, rights, breach plan) | `privacy.md` | written |
| Visual assets (app icons, favicons, generated images, alt text, provenance) | `visual-assets.md` | written |
| Exercise science (training volume, frequency, effort, rest, progression, beginner programs, machine safety) | `exercise-science.md` | written |
| Nutrition and energy targets (BMR, TDEE, deficits, floors, protein, BMI) | `nutrition-energy.md` | written |

## Using it
1. List the fields the work touches.
2. Read the sheets that fit. They are a reference, not a gate.
3. A field with no sheet: research it (delegate to the Researcher; brief per GLOBAL §4), write `<field>.md` in the kit, add it to the index, then write the spec.
4. For high-stakes work, have a second agent look for standards the spec missed.
5. When the user names a standard you missed, add it to the right sheet in the kit (or a new sheet) right away.

Where to write: the kit repo, `~/Desktop/Agent-kit/skills/standards/`. Never an installed copy (Antigravity's copies are overwritten by the installer). Tell the user in one line. If you cannot write outside the project, draft the sheet in the project's `docs/` and tell the user to move it.

## Grading sources and claims
- Prefer, in order: the standard or law itself; the vendor's or standards body's own docs; a named expert's published work; everything else. Blogs, forums and AI summaries only point to a primary source.
- Label each claim you carry into a spec: **validated** (checked against the primary source, cited), **directional** (from a summary or secondary source; worth following, not proof) or **unvalidated** (not checked; never cite it as a standard).
- A sheet line that was not checked against its primary source says so in the line, as `payments.md` does for the SAQ A-EP and D summary.

## Sheet format
```markdown
# <Field>
## When it applies
## Standards
- **<Name>**: <rule in one line>. Why: <one line>. Source: <URL>
## Rules worth keeping
- <rule learned from past work, with date>
```
