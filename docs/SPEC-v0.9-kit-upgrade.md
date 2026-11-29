# Spec: v0.9.0 kit upgrade

Status: built. Size: Hardened (picked by the owner, 2026-11-30). Idea source: the public agency-agents repository (msitarzewski/agency-agents), used for concepts only (D47). Nothing was copied; every rule is rewritten in the kit's own words with primary sources.

## Part A: plain language

### What changes for the user
- Agents report with five status words (`PASS`, `FAIL`, `HOLD`, `NOT TESTED`, `NOT DETERMINED`) instead of "looks good". A check that did not run can never read as a pass.
- Five brief cards in `templates/briefs/` (research, implementation, bulk, review, audit) give workers that load no rule files everything they need. On stock T3 Code they stand in for the crew.
- Three new standards sheets: accessibility, payments, privacy. Web security, web production and AI agent security are updated to the 2025 and 2026 editions of their standards.
- Six starters get sharper jobs: Manager (escalation filter, six-line brief), Fixer (scope self-check), Tester (screenshots first, flake table), Reviewer (drift list, verdict word), Guard (leaks common in AI-written code), Client update (fixed shape).
- Skills: `feature` lists seven failure modes; `bots` has a build-or-not gate; `handoff` boot can map the codebase; `anti-slop` UI has a design contract and finish gate; `client` intake and proposal get a call goal, a now-vs-wanted table and a one-page summary.
- `tools/check.sh` gains three checkers with tests: Markdown fences and links, skill frontmatter, and starter and brief structure (including template souls in sync with `SOUL.md`).

### Both tiers
Every change works on stock T3 Code (Lite). T3 Noir (Full) gets the same starters through `template.json`, whose soul is now checked against `SOUL.md`. No new message type, level or fork feature is needed.

### Out of scope
- A bot per agency-agents role. Only selected ideas were taken (D47).
- New fork features. The Noir thread is told about template and `rules/BOTS.md` changes through the owner, not by the kit.

### Acceptance criteria
1. Given any bot `done` or `verdict`, when it reports checks, then each check starts with a status word, and `rules/BOTS.md` §5 and §11, `templates/bots/dod.md` and `bots-core.md` say so.
2. Given a worker brief, when the lead copies a card from `templates/briefs/`, then it has `## Goal`, `## Scope`, `## Rules`, `## Checks` and `## Return`, and `node tools/check-templates.mjs` fails if one is missing.
3. Given the 15 starters, when `node tools/check-templates.mjs` runs, then each `TASK.md` has a loader prompt and `## Test and stop`, each schedule appears in `TASK.md`, each starter is in the `bots` skill table, and each `template.json` soul equals its `SOUL.md` without "Who I work for" and with `<x>` as `[x]`.
4. Given a Markdown file in the repo, when `node tools/check-markdown.mjs` runs, then unclosed fences and broken relative links fail.
5. Given a skill, when `node tools/check-frontmatter.mjs` runs, then a missing or malformed `name` or `description` fails.
6. Given the standards index, when a reader looks for accessibility, payments or privacy, then each has a sheet with sources, and the index explains source grading and claim labels.
7. Given `bash tools/check.sh` and both installer test suites, when they run, then they pass.

## Standards applied
- WCAG 2.2 AA, WAI-ARIA 1.2, ARIA Authoring Practices Guide (accessibility sheet).
- OWASP Top 10:2025, ASVS 5.0.0, RFC 9700, OpenID Connect Core (web security).
- OWASP Top 10 for LLM Applications 2026 and for Agentic Applications 2026 (AI agent security; bots skill).
- PCI DSS v4.0.1 and the 2025 SAQ A revision; Stripe and PayMongo idempotency and webhook docs (payments).
- GDPR Arts. 5, 6, 15 to 18, 20, 21, 33, 35; ePrivacy Directive Art. 5(3); RA 10173 (Secs. 12, 13, 16, 18) and NPC Circulars 16-03 and 2022-04 (privacy).
- Keep a Changelog, SemVer, Conventional Commits (release).

## Part B: technical notes
- Status words live in GLOBAL §6, BOTS §5 and §11, `dod.md`, `bots-core.md`, `templates/bots/AGENTS.md` and the audit brief.
- `tools/check-templates.mjs` requires `## Test and stop` and a ```` ```text ```` loader block. Multi-trigger starters (Reviewer, Anti-slop) keep loader prompts under `## Trigger ...` headings, so a fixed `## Loader prompt` heading is not required.
- Soul sync: `soulForTemplate()` normalizes line endings, drops `## Who I work for` and turns `<x>` into `[x]` (the template validator forbids `<` and `>` in `soul`).
- `tools/check.sh` section 5 runs the three checkers and their tests before the existing validators; the old awk link loop is gone. Without node, the script prints every check it skipped.
- `check-templates` hardening after the audit: a missing `templates/briefs/` folder or a missing `soul` string fails; headings inside code fences do not count; schedule times and intervals must appear as whole tokens in `TASK.md`.
- `check-frontmatter` rejects malformed YAML the simple parser cannot read safely: no space after a key's colon, unbalanced or unescaped quotes, flow `[...]` or `{...}` values, reserved leading characters, unquoted `: ` or ` #` inside a value. `name` must be lowercase words joined by single hyphens.
- The audit found that four SOUL.md files lacked Never items their old template souls had (Manager: raising a bot's level; Reviewer: running untrusted PR code or editing files; Bug hunter: editing issues outside the project; Deps: majors or failing updates in the PR). They were added back before the souls were synced.

### Known limits
- The payments sheet's SAQ A-EP and SAQ D summary is directional, not checked against the SAQ PDFs; the line says so. The PCI DSS v4.0.1 release date was not confirmed from the PCI SSC library and is left out.
- The privacy sheet is engineering guidance, not legal advice. NPC registration thresholds are left to the circular.
- The new checkers parse Markdown with simple rules (CommonMark fences, inline links). Reference-style links and HTML links are not checked. Link targets with parentheses or percent-encoded characters, HTML comments, and case-only path mismatches (which pass on Windows and macOS but break on Linux) are not handled; CI on Linux catches the last one.
- `check-frontmatter` is not a full YAML parser. It reads plain, quoted and block scalars at the top level and rejects what it cannot read; nested maps are skipped.
- The SAQ A "in force 31 March 2025" date comes from the PCI SSC blog post cited on that line, not from the SAQ PDF.
