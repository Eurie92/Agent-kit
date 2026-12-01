# Plan: bot company (v0.10)

Spec: `docs/SPEC-v0.10-bot-company.md` (approved 2026-12-01; Balanced). Branch: `feat/bot-company`.

| # | Task | Verify |
|---|---|---|
| 1 | Spike: can a scheduled run call `run_scheduled_task_now` on a paused task | Target task `lastRunStatus` "succeeded" (D54); spike tasks deleted |
| 2 | `tools/board.mjs` + test (AC 9 to 12) | `node tools/test-board.mjs` |
| 3 | `tools/crew-preset.mjs` + test (AC 1 to 3) | `node tools/test-crew-preset.mjs`; Company output passes `validate-crew` |
| 4 | `tools/lite-bots.mjs` + test (AC 4 to 8) | `node tools/test-lite-bots.mjs`; dry run on a real Company crew |
| 5 | Manager at Work, worker board lines, Lite "Needs you" wording, `<KIT_DIR>` paths (AC 13, 14) | `check-templates`, `validate-bot-templates` |
| 6 | `setup` Q9, `bots` skill, templates README, README, CHANGELOG, DECISIONS D51 to D54, `check.sh` (AC 15) | Read-through; `bash tools/check.sh` |
| 7 | Anti-slop check, commit, PR, merge | `slop-scan` output; PR merged |

# Plan: Improver v2 and the Anti-slop bot (v0.8.0)

Spec: `docs/SPEC-v0.8-improver-anti-slop.md` (approved 2026-11-29 with every recommendation, Q1 to Q13; Balanced). Branch: `feat/v0.8-improver-anti-slop`. More bots from the owner may be added to the spec before task 2 starts.

| # | Task | Who | Verify |
|---|---|---|---|
| 1 | Spike (read-only, 30 min): impeccable command-line tool with JSON output; knip and jscpd flags for changed files only; can a scheduled T3 task start a child in the same worktree | Researcher | Short report with sources; spec B4/B5 updated if an answer changes them |
| 2 | Rules and skill text: BOTS §6 rewrite, §11 item 4, §12 anti-slop manners; `templates/bots/dod.md` item 4; GLOBAL §1 one line; `skills/anti-slop/SKILL.md`, `code.md`, `ui.md`, `writing.md`; link from `ui-visual-design.md` | Lead | Read-through; rules in own words with source links (D44) |
| 3 | `schemas/improver.schema.json`, `tools/validate-improver.mjs`, `tools/test-validate-improver.mjs`, `check.sh` line | Implementation | Spec G/W/T 13; `node tools/test-validate-improver.mjs` passes |
| 4 | `tools/improver.mjs` (`baseline`, `try`, `status`) and `tools/test-improver.mjs` on a temp git repo with fake score commands; `check.sh` line | Implementation (parallel with 5) | Spec G/W/T 1 to 12 each have a passing test |
| 5 | `tools/slop-scan.mjs` and `tools/test-slop-scan.mjs`; `check.sh` line | Implementation (parallel with 4) | Spec G/W/T 14 to 16 each have a passing test |
| 6 | Starters: Improver v2 (calls the script, fresh child per try when possible), new `anti-slop` (panda, mint, Report, webhook and poll, weekly debt scan), Fixer self-check; validator test count 15; `kit-anti-slop` in crew schema and validator | Implementation | `node tools/test-validate-bot-templates.mjs`, `node tools/test-validate-crew.mjs`; G/W/T 17 to 20 covered by the loader text and checked by hand |
| 7 | Wiring: `feature` skill self-check step; `bots` skill starters table (15 rows); `setup` Q9 default set plus the Improver score question | Lead | Read-through |
| 8 | README, CHANGELOG `[Unreleased]` v0.8.0, STATE, spec status | Lead | Read-through; no private paths or names (D26) |
| 9 | Proof: `bash tools/check.sh`, both installer tests | Bulk | Pass output pasted (G/W/T 21) |
| 10 | Audit of `tools/improver.mjs` (runs config commands, resets git) | Auditor, fresh context | Findings fixed or answered |
| 11 | Pull request; CI green on Linux, macOS, Windows; merge with the owner's "yes"; tag v0.8.0 when the owner says so | Lead | PR link, CI state |

Later, in the fork after R8.1 and R8.2: the app reads `improver.json`, runs the score itself and enforces the write-deny list; Improver tries on the board; Anti-slop in **Set up from Agent-kit**.

# Plan: macOS/Linux installer and public scrub (v0.4.0)

Spec: `docs/SPEC.md`, first section (scope Balanced, picked 2026-11-24). Branch: `feat/cross-platform`.

| # | Task | Verify |
|---|---|---|
| 1 | D26 scrub: D17, D18, D21 and D29 drop the local user path, private project names and account names; LESSONS keeps the owner's words | `git grep` for the user path, project names and account label finds nothing |
| 2 | `install/install.sh`: port of `install.ps1` (flags, `local/` check, managed block with CRLF, symlinks, Gemini copies, relink, prune, backups, `~` imports, space fallback, Codex size warning) | Task 3 tests |
| 3 | `install/test-install.sh`: fake-home tests for every behavior above | All checks pass in Git Bash (`MSYS=winsymlinks:sys`) |
| 4 | `.github/workflows/install-sh.yml`: Linux (bash 5) + macOS (system bash 3.2); one run from the branch via a temporary push trigger, then manual-only | Run green on both; trigger removed in the next commit |
| 5 | README, `setup` skill §6, playbooks/standards wording, CHANGELOG 0.4.0, DECISIONS D26/D31/D32, SPEC | Read-through |
| 6 | Commit and push `feat/cross-platform`; merge waits for the user's OK | `git log`, `git status` clean |

# Plan: setup interview and shareable config (v0.3.0, done)

Spec: `docs/SPEC.md`, second section (approved 2026-11-24). Branch: `feat/setup` (merged).

| # | Task | Verify |
|---|---|---|
| 1 | Move routing to git-ignored `local/MODELS.md`; add `rules/MODELS.example.md` with presets A/B/C; add `local/PREFS.md`; ignore `local/` | `git check-ignore -v local/MODELS.md` → `.gitignore` rule (case 3) |
| 2 | Installer: read `rules/GLOBAL.md` + `local/MODELS.md` + `local/PREFS.md`; stop with exit 1 and no changes if a local file is missing (not for `-Uninstall`) | Fake-home tests: case 1 (exit 1, home untouched), case 2 (3 imports, copies hold all three, second run "Nothing to change"), case 6 (old 2-import block replaced in place, outside text and CRLF kept) |
| 3 | GLOBAL header and §1 point to `local/`; chat style moves to PREFS | Read-through; case 5 |
| 4 | Point `handoff`, `kickoff`, `playbooks`, `audit` and the project `AGENTS.md` template to `local/MODELS.md`; `audit` works with no auditor | `grep` finds no `rules/MODELS.md` outside history files |
| 5 | `skills/setup/SKILL.md` and root `INSTALL.md` | Case 4: a fresh Sonnet agent installs into a fake home with pre-filled answers |
| 6 | README, CHANGELOG 0.3.0, DECISIONS (D26 narrowed, D28–D30), SPEC status | Read-through |
| 7 | Re-run the real installer twice | Second run "Nothing to change"; live Claude block has 3 imports |
| 8 | Case 5: a fresh Claude child states its routing and chat style | Child answer matches `local/` |
| 9 | Commit and push `feat/setup`; merge waits for the user's OK | `git log`, `git status` clean |
