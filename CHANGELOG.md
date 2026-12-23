# Changelog

All notable changes to this kit. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions: [SemVer](https://semver.org/).

## [Unreleased]
Built from `docs/AUDIT-v0.11-dynamic-delegation.md` (Balanced). The lead builds; workers start only when they save time. The kit loads less text.

### Changed
- GLOBAL §4: delegation through a gate (parallel, flood, fresh eyes, quota, images) and a brief test instead of size triggers. Long test and build runs go to a background shell in the lead's thread. Forks for parallel parts that need the thread's context; a read-only explore agent for codebase sweeps.
- `rules/GLOBAL.md` trimmed from 10.0 KB to under 6 KB. Account-switch steps and worker rules moved to `templates/briefs/README.md` (read only when starting a worker); the lesson entry format moved to the `handoff` skill.
- `rules/MODELS.example.md`: the lead builds by default; implementation is for standalone parallel parts; bulk no longer takes test runs.
- Skills: `feature`, `ship` and `client` stop delegating long runs by size; `handoff` boot reads only Open decisions; `setup` writes a short `local/MODELS.md` and no longer asks about bots. Shorter `setup` and `anti-slop` descriptions.
- `tools/check-templates.mjs` checks brief cards only.
- Speed rules from a 21-day usage audit: related tests while building and the full suite once before the PR (GLOBAL §5, `rules/DONE.md`, `feature`); runs over about 1 minute go to a background shell with a time limit (GLOBAL §4); a thread stops taking new tasks after its second auto-compact (GLOBAL §11).

### Added
- `rules/DONE.md`: the Definition of Done on its own, used by `feature` and `ship`.

### Removed
- Bots and crew, parked at tag `v0.10.0`: the `bots` skill, `rules/BOTS.md`, `templates/bots/`, crew and improver examples and schemas, `tools/` board, crew-preset, lite-bots, improver, render-bot-template and the bot, crew and improver validators with their tests, bot template install in both installers, setup Q9 and GLOBAL §13.
- A PowerShell cache file committed by mistake under `Microsoft/` (now git-ignored).
- Old specs and the finished v0.10 plan moved to `docs/archive/`.

## [0.10.0] - 2026-12-01
Built from `docs/archive/SPEC-v0.10-bot-company.md` (Balanced). Last release with bots and crew.

### Added
- Bot presets: `tools/crew-preset.mjs` builds `crew.json` for Starter (5), Company (13, with the crew entry) or Custom. `--client` adds Client update.
- `tools/lite-bots.mjs`: builds every bot folder in `~/bots/<slug>/` and a paused `schedule_task` list (`~/bots/lite-tasks.json`) for stock T3 Code. Keeps `MEMORY.md` and hand-edited files.
- `tools/board.mjs`: the Lite board, one JSON Lines file per project in `~/bots/board/` (`post`, `open --for`, `tail`).
- Tests for all three, run by `tools/check.sh`.

### Changed
- Manager starter moves to Work level and hands out work to Fixer, Tester, Researcher, Bug hunter and Shipper; on Lite it posts to the board and wakes the worker with `run_scheduled_task_now`.
- Worker starters read the board first on Lite and close tasks with a `done` post.
- `bots-core.md` and `rules/BOTS.md`: on Lite, "Needs you" means the run's thread; §5 describes the Lite board.
- Starter `TASK.md` files use `<KIT_DIR>/` for `dod.md` and the anti-slop skill, so prompts point at real paths.
- `setup` Q9 offers the presets (Company recommended) and builds Lite bots. The `bots` skill gets a Lite fast path; the docs no longer say only 4 starters have a `TASK.md`.
- README: fixed the broken Windows `copy` line for `routing.example.json`, listed Node.js 18+ as a requirement, said plainly that T3 Code is optional, showed what bots work where (alone, stock T3 Code, the fork), listed the current bot setup limits, and described a one-role fallback through a one-account pool.

## [0.9.0] - 2026-11-30
Idea source: concepts from [agency-agents](https://github.com/msitarzewski/agency-agents), rewritten in the kit's own words (D47). Built from `docs/SPEC-v0.9-kit-upgrade.md`.

### Added
- Status words for every check: `PASS`, `FAIL`, `HOLD`, `NOT TESTED`, `NOT DETERMINED` (GLOBAL §6, `rules/BOTS.md` §5 and §11, `dod.md`, `bots-core.md`). No new message type.
- `templates/briefs/`: brief cards for research, implementation (with a scope self-check), bulk, review (with a drift list) and audit. The Lite stand-in for a crew.
- Standards sheets: `accessibility.md` (WCAG 2.2 AA, the six new 2.2 criteria, ARIA, axe plus manual passes), `payments.md` (card data off your servers, PCI DSS 4.0.1 and the 2025 SAQ A change, idempotency, webhook inbox, order states, reconciliation) and `privacy.md` (RA 10173 and NPC circulars, GDPR, retention, rights, breach plan). The standards index adds source grading and claim labels.
- `tools/check-markdown.mjs`, `tools/check-frontmatter.mjs` and `tools/check-templates.mjs`, each with a test, run by `tools/check.sh`. `check-templates` also checks that each starter's `template.json` soul matches its `SOUL.md`.
- `feature`: a failure-mode table (bad input, timeout, partial write, retry, duplicate, auth lost, abort). `bots`: a build-or-not gate (frequency, risk, checkability, cost). `handoff`: an optional three-level codebase map on boot. `anti-slop` UI: a design contract and a PASS/HOLD finish gate. `client`: a call goal, a now-vs-wanted table in the brief, and a one-page proposal summary.

### Changed
- Starters: Manager (three-tier escalation filter, six-line brief with one priority), Fixer (scope self-check, status words), Tester (screenshots first, flake table), Reviewer (drift list, PASS/FAIL/HOLD verdict), Guard (leaks common in AI-written code, known false positives), Client update (fixed shape). Every template soul is synced from `SOUL.md`, and four souls get back Never items the old templates had (Manager, Reviewer, Bug hunter, Deps). Shipper's `TASK.md` has a "Test and stop" section.
- `web-security.md`: OWASP Top 10:2025, ASVS 5.0 sign-in chapters, AI-code leaks, sessions, OIDC and tenant isolation. `web-production.md`: one page per intent, AI crawler tokens, `llms.txt`, lab vs field data. `ai-agent-security.md` and the `bots` skill: OWASP LLM Top 10 2026 IDs and the Agentic Top 10 2026, plus delegation, approval-gate, cost-cap and MCP items.
- `tools/check.sh`: the awk link loop is replaced by `check-markdown.mjs`; without node it lists every check it skipped.
- `check-templates` fails on a missing `templates/briefs/` folder or `soul`, ignores headings inside code fences and matches schedules as whole tokens. `check-frontmatter` rejects malformed YAML values and names with leading, trailing or double hyphens.

## [0.8.0] - 2026-11-29
### Added (v0.8.0, Improver v2 and Anti-slop)
- Improver v2: hill climbing with a script that decides. `tools/improver.mjs` (`baseline`, `try`, `status`) runs the score command from the project's approved `improver.json`, keeps a try only when the score beats the baseline by the set margin and the full tests pass, and otherwise resets the change. It refuses tries that touch protected paths at any depth (tests, CI, tool config, manifests, `.env*`, `improver.json`), checks both sides of a rename, resets only to a commit in the branch's history and needs a clean worktree for the baseline. Known limits (changes to git-ignored files, `runs: 1` noise check) are in the v0.8 spec. New `schemas/improver.schema.json`, `rules/improver.example.json`, `tools/validate-improver.mjs`, with tests run by `tools/check.sh`. The Improver starter calls the script; `setup` asks for the score when the owner turns the Improver on.
- Anti-slop: new `skills/anti-slop/` (three levels, Block, Fix or explain, Polish; checklists for code, UI and writing, in the kit's own words with sources) and `tools/slop-scan.mjs`, a zero-dependency scanner of added lines that runs nothing from the repo, with `slop-ignore: <reason>` and a `.slop.json` read from the base branch. New `anti-slop` starter (Report level, panda on mint): one edited comment per pull request, project tools only on trusted pull requests, a weekly debt list in the Manager brief. It is in `setup`'s default bot set and starts paused.
- Standards sheets for exercise science and nutrition and energy.

### Changed (v0.8.0)
- Slop is stopped earlier: GLOBAL §1, Definition of Done item 4, the `feature` skill's verify step and the Fixer starter run the anti-slop quick check on their own diff before a pull request. `rules/BOTS.md` §6 describes the Improver v2 loop and §12 the anti-slop manners.
- 15 kit starters; the crew validator knows `kit-anti-slop`.

## [0.7.0] - 2026-11-29
### Added (v0.7.0, bots like a real team)
- `rules/BOTS.md`: rules for bots and crews: outward stop list, handoffs, Improver loop, memory, images and untrusted text, limits, 9 stages with owners and gates, a 12-item Definition of Done, bot manners and crew rules. GLOBAL §13 "Bots and crew" points to it; the `feature` and `ship` skills use its Definition of Done.
- Image route: optional `image` routing role (Codex, ChatGPT sign-in) with `noFallback`, so images never fall back to another model. GLOBAL §4 explains it; `next-account.mjs` and `validate-routing.mjs` honor it, with tests. New `skills/standards/visual-assets.md` (app icons, adaptive icons, manifest icons, favicons, WCAG 2.2 1.1.1 and 1.4.11, provenance).
- `local/crew.json`: which bots and crews each project wants. New `schemas/crew.schema.json`, `rules/crew.example.json`, `tools/validate-crew.mjs` and its test, run by `tools/check.sh`.
- 14 kit bot starters (Manager, Reviewer, CI fixer, Bug hunter, Shipper, Saver, Janitor, Client update, Deps, Guard, Fixer, Tester, Researcher, Improver), all paused with schedules off; the installer renders them into T3 Code and T3 Noir.
- `setup`: optional image route and bots questions, scanner install offer, and the Codex `image_generation` check.
- Kit `AGENTS.md` and `docs/STATE.md`; standards entries for Definition of Done, code review, trunk-based development, DORA, blameless postmortems, grouped dependency updates and multi-agent design.

### Changed
- D16: Codex is on for the `image` role only. `bots` skill v3: crew setup, image section, 14-starter table.

### Changed
- GLOBAL §1: agents reply in English by default, even when the user writes in another language, and switch only when the user asks. The rule covers the lead, workers and bots. `setup` states the default when it asks for the chat language.

### Added
- Bot templates gallery (Full tier): added `template.json` to each starter in `templates/bots/starters/` (`saver`, `reviewer`, `shipper`, `client-update`) with `id: "kit-<name>"` and `category: "Agent-kit"`. Both `install/install.sh` and `install/install.ps1` now copy them to `<T3 home>/bots/templates/kit-<name>/template.json` (`T3CODE_HOME` if set, else `~/.t3`, skipped if missing, independent of `--harness` / `-Harness`, removed on `--uninstall` / `-Uninstall`). Added `tools/validate-bot-templates.mjs` and `tools/test-validate-bot-templates.mjs` (wired into `tools/check.sh`), plus installer tests and doc updates.
- Account pools: several accounts on one provider (for example five Antigravity accounts in T3 Code) that worker roles use in turn. `local/routing.json` gets optional `pools` (account order, `addNew`, `cooldownHours`, `whenEmpty`) and a role `pool` field. New `tools/next-account.mjs` picks the account, model and options for a role and walks the chain (pool, then `whenEmpty`, then `fallback`); `--spent` remembers an account at its limit in `local/account-state.json` until it resets, so every thread skips it. The validator checks pool wiring and that the fallback can run every worker role; `fallback` now requires `provider`, and prototype names such as `constructor` no longer slip past unknown-field checks. GLOBAL §4, `setup`, `MODELS.example.md` and the README explain it. Tests in `tools/test-next-account.mjs`, run by `tools/check.sh`.
- `local/routing.json`: `setup` now writes a machine-readable copy of `local/MODELS.md` (roles, models, effort, accounts, excluded models and providers, fallback) from the same answers and keeps both in sync. T3 Code and other hosts read it at `$AGENT_KIT_HOME/local/routing.json`, falling back to `~/Desktop/Agent-kit/local/routing.json`. New `schemas/routing.schema.json`, `rules/routing.example.json`, and `tools/validate-routing.mjs` (no dependencies) with a test, run by `tools/check.sh` and CI.
- `bots` skill: set up a named agent with its own folder that runs on a schedule or a signed webhook. Lite tier on stock T3 Code (a scheduled task whose prompt loads the bot folder, using `schedule_task`); Full tier notes for a private T3 Code fork (rebrand before sharing). Safe defaults and ten security rules taken from the new security sheets.
- `templates/bots/`: `SOUL.md`, `MEMORY.md`, `AGENTS.md`, `bot.json`, and four starter bots (`saver`, `reviewer`, `shipper`, `client-update`), each with a ready `schedule_task` input.
- `standards`: `web-security.md` and `ai-agent-security.md` sheets (OWASP ASVS, OWASP Top 10 for LLM Applications 2025, OWASP AI Agent Security Cheat Sheet).
- README: "Bots" section.

### Changed
- `bots` skill v2: a Full tier setup path (gallery templates including the kit starters, paused start, projects, Access tab, Who can ask, first chat, one schedule, stop test), a level picker (Watch, Report, Work, Ship) mapped to the templates, export and import, and a tier table that lists the Full tier's levels, Needs you inbox and audit trail. Crews and "run as crew" are marked as not available yet.
- GLOBAL §4: a concrete delegation check. Any command or read expected to take more than about 2 minutes (full or package-wide test, typecheck, lint, check or build runs) or to read more than about 5 files goes to the bulk role; the lead runs only quick targeted checks. Running threads must be told about a routing change as a message.

## [0.6.0] - 2026-11-24
### Added
- `client`: a QA check phase (6 of 9) between build and UAT. We check the release candidate on staging against the spec, the proposal and the standards sheets, with proof per row, before the client sees it. New template `templates/client/QA.md`.
- `standards`: three new sheets. `ui-visual-design.md` (tokens, type, color, spacing, components, motion with exact durations and easings, and a list of "AI slop" tells to avoid), `web-production.md` (responsive, Core Web Vitals, images, fonts, premium motion with reduced-motion rules, SEO, launch checks) and `product-quality.md` (forms, state, payments, security, support). Conflicts between sources are resolved in the sheets.
- `kickoff` and `client` design steps follow the UI sheets; `ship` runs the web "Before launch" list for websites.
- `client` skill: client work from first message to handover in gated phases (intake, proposal, kickoff, design, build, QA, UAT, ship, handover), with change requests and rules on prices and client data.
- `templates/client/`: BRIEF, PROPOSAL, UAT and HANDOVER templates.
- `kickoff`: a design step (tokens, key screens, screenshots at 375 px and 1280 px, user approval) before the plan.
- README: "Orchestration" explains how the lead orchestrates workers through `local/MODELS.md` and the harness (`delegate_task` child threads in T3 Code, native subagents elsewhere), with a diagram.
- README: "Client work" section with the client flow, its gates and files.
- GLOBAL §6: a change to user-visible behavior updates the README or docs in the same change, or says why not.

### Changed
- GLOBAL §9: an undecided point the user hands over ("pick a sensible option") is Decided on delegation: build the simplest reversible version and list it for the user to confirm. Open is only for points the user still holds.
- GLOBAL §3: small tasks skip the size question, spec, plan and STATE/DECISIONS files.
- `handoff`: `save` fixes stale DECISIONS entries; `boot` flags DECISIONS that contradict STATE.
- README: delegation is for big work; small builds stay with the lead.
- `audit` skill, `MODELS.example.md` and `setup`: a one-vendor setup may use a same-vendor auditor in a fresh context, and the audit report must say it shares the builder's blind spots.

## [0.5.0] - 2026-11-24
### Added
- Contributor setup: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` (private vulnerability reports), a pull request template, issue forms (bug, idea, new playbook or standards sheet), `CODEOWNERS` and Dependabot for GitHub Actions.
- CI (`.github/workflows/ci.yml`) on every pull request and push to main: repo checks and ShellCheck on Linux, `install.sh` tests on Linux and macOS, PSScriptAnalyzer and `install.ps1` tests on Windows.
- `install/test-install.ps1`: tests for `install.ps1` against fake homes (31 checks).
- `tools/check.sh`: skill front matter, no tracked `local/` files, ASCII-only `.ps1`, shell syntax and relative Markdown links.
- Release workflow: pushing a `vX.Y.Z` tag publishes a GitHub release with that version's CHANGELOG section.

### Changed
- README rewritten: badges, why, install options, daily-use commands with a sample session, a diagram of how it works, and a FAQ.
- The manual-only `install-sh.yml` workflow is replaced by CI (Actions minutes are free on a public repo).

## [0.4.0] - 2026-11-24
### Added
- `install/install.sh`: installer for macOS and Linux, with the same options, behavior and output as `install.ps1`. Skills are symlinks instead of junctions; Antigravity still gets copies. It runs on bash 3.2 (the macOS default) and later, with POSIX tools only.
- `install/test-install.sh`: tests for `install.sh` against fake homes in a temp folder (missing `local/`, dry run, two runs, user text and CRLF kept, relink, prune, broken markers, foreign links, uninstall, harness list, `~` imports, a kit path with a space, the Codex size warning).
- `.github/workflows/install-sh.yml`: runs those tests on Linux (bash 5) and macOS (the system bash 3.2). Manual trigger only. The one run before release passed 56 of 56 checks on both.

### Changed
- `setup` runs `install.sh` on macOS and Linux instead of wiring files by hand.
- README: macOS/Linux requirements and quick start; the wiring table names junctions (Windows) and symlinks (macOS, Linux).
- `docs/DECISIONS.md` no longer names a local user path, private projects or account names (D26).
- The repo is public. Its history starts fresh at this release.

## [0.3.0] - 2026-11-24
### Added
- `setup` skill: reads the user's existing global rules and skills, reports clashes, interviews them one question at a time (tools, models and accounts, routing, auditor, chat style, lead effort, personal rules), writes `local/`, runs the installer and verifies.
- `INSTALL.md`: instructions for an agent asked to install the kit.
- `rules/MODELS.example.md`: model layers, lead-effort guidance and three routing presets (one vendor; one vendor plus an outside auditor; mixed vendors).
- `local/MODELS.md` and `local/PREFS.md`: each user's routing and preferences, git-ignored.

### Changed
- **Breaking:** the installer needs `local/MODELS.md` and `local/PREFS.md`. If either is missing, it stops before changing anything and points to `setup`. Run `setup` (or create both files by hand) before re-running the installer.
- Model routing moved from `rules/MODELS.md` (removed) to `local/MODELS.md`. The Claude block now imports three files; the Gemini and Codex copies contain all three.
- Chat style moved from GLOBAL §1 to `local/PREFS.md`. With no preference set, chat is plain and short.
- The `audit` skill works without an auditor: it offers a fresh-context review by the advisor model.
- References to the routing file (`handoff`, `kickoff`, `playbooks`, `audit`, the project template `AGENTS.md`, README) point to `local/MODELS.md`.

### Fixed
- Installer: `-Harness claude,gemini` failed when run with `powershell -File`, because the list arrived as one string. The installer now splits on commas, ignores case and spaces, and names an unknown value.

## [0.2.0] - 2026-11-24
### Changed
- Model routing: Claude Sonnet 5.5 for implementation and research, Claude Haiku 5.5 for bulk. Gemini 4 Neon is the outside auditor only, started async. Gemini Hydrogen and Flash are paused while Antigravity children in T3 are slow.
- Installer: Antigravity gets real copies of the skills (it does not follow junctions). Old Gemini skill junctions are replaced on the next run.
- `handoff` boot and the project template `AGENTS.md`: if the kit rules are not in the agent's context, the agent reads them from `~/Desktop/Agent-kit/rules/`. Antigravity inside T3 Code loads skills but no rule files (global or project), so in T3 it starts with `boot`.
- `kickoff` is manual: the rules and README tell the user to run `/kickoff` or say "kickoff".
- `handoff` boot no longer flags the docs-only save commit as a mismatch.

### Fixed (from the v0.1.0 outside audit)
- Installer: updates the managed block in place (no duplicates, CRLF kept), skips files with broken markers, relinks dangling junctions, prunes skills removed from the kit, backs up skill copies before replacing them, uses `@` imports only when the kit path has no spaces, and warns when `~/.codex/AGENTS.md` passes 24 KB.
- `ship`: release notes and audit fixes come before the clean-state commit and the checks; a first release scans every tracked file for secrets.
- Rules: work on a feature branch; ask before committing straight to main, force-pushing or rewriting pushed history; redact secrets in output, docs and briefs; lessons keep the user's words plus an English translation; standards scoped to non-trivial work.
- `feature` and `kickoff`: stop for Part A approval; build on a feature branch; template paths point to the kit; research briefs carry the search cap and time budget; `kickoff` adds `@AGENTS.md` to a project `CLAUDE.md`.
- `audit`: time budget and search cap in the brief; unsure high findings go to the advisor or user; one re-audit of the fix diff.
- `playbooks` and `standards`: new sheets are written in the kit repo, not an installed copy.
- `handoff` save: stages only the changed doc files, by name.
- Project template `DECISIONS.md`: uses the GLOBAL §9 kinds and adds "What would change it".
- Kit lessons: English translations of the user's quotes.
- `.gitattributes`: LF line endings, except `.ps1` files, which check out with CRLF for Windows PowerShell.

## [0.1.0] - 2026-11-24
### Added
- Global rules (`rules/GLOBAL.md`) and model routing (`rules/MODELS.md`).
- Skills: kickoff, feature, handoff, ship, audit, playbooks, standards.
- Seed playbooks: web, bot, extension, app. Standards sheet: software delivery.
- Project templates: AGENTS.md and docs (STATE, SPEC, PLAN, DECISIONS, LESSONS, RESEARCH).
- Windows installer with dry run, backups, uninstall and per-harness selection.
