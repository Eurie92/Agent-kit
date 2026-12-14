# Spec v0.10: bot company (Balanced)

Status: approved by the owner (2026-12-01), built. Size: Balanced (picked by the owner, 2026-12-01).

## Part A: plain language

### What changes for the owner
1. **Pick a roster, not five fixed bots.** `setup` offers three presets per project:
   - **Starter** (5): Saver, Reviewer, Guard, Deps, Anti-slop. Today's default.
   - **Company** (13, recommended): Manager (VP), Saver (Secretary), Fixer, Tester, Reviewer, Researcher, Guard, Deps, Anti-slop, CI fixer, Bug hunter, Janitor, Shipper. Client update is added for client projects. Improver stays off until you turn it on.
   - **Custom**: tick any of the 15 starters.
   Company also writes the crew entry, so Manager, Fixer, Tester and Researcher exist as a team.
2. **Bots work without T3 Noir.** On stock T3 Code, `setup` builds each bot for you: the `~/bots/<name>/` folder, filled in, and one scheduled task per job. Everything starts paused. You get one list to approve, not 13 manual setups. In T3 Noir, **Set up from Agent-kit** still works as before.
3. **The Manager hands out work.** Manager moves from Report to Work level. It reads findings, writes a task to the project's board, and wakes the right worker (Fixer, Tester, Researcher, Bug hunter, Shipper). Workers with no timer only run when the Manager gives them a task, so Company does not cost much more than Starter.
4. **Bots talk through a shared board.** Each project gets one board file in `~/bots/board/`. Bots post the same message types they use in T3 Noir (`status`, `done`, `bug`, `question`, `verdict`, `escalation`, `system`). A small tool reads and writes it, so no bot edits the file by hand.
5. **Small fixes.** Bots on stock T3 Code ask in their own thread, not in "Needs you" (fork only). Reviewer and Fixer prompts point at the kit's real `dod.md` path. The docs stop saying only 4 starters have a `TASK.md`.

### What stays the same
- Your "yes" is still needed to merge to main, deploy, publish, delete, touch secrets or spend money (GLOBAL §8, `rules/BOTS.md` §3).
- Every bot starts paused. You turn on one bot and one schedule at a time.
- At most 3 bots run at once per project.
- The T3 Noir app (sidebar, inbox, bot chats) is not changed here. That work is in the T3 Noir thread.

### Out of scope
- Auto-approval of low-risk jobs (Hardened).
- Bots on plain Claude Code or Codex with no T3 Code. The README says to use one-off workers there. A cron or Task Scheduler path is a later step.
- Installer changes. The Lite builder runs from `setup`, not from the installer.

### Risks
- **More bots, more tokens.** Company has 13 bots. Mitigation: workers have no timer; only Manager, Saver, Guard, Deps, Anti-slop, Reviewer, CI fixer and Janitor run on a schedule, and all start paused.
- **A Manager at Work level can do more harm if hijacked.** Mitigation: board text is data, not orders; Manager can only assign kit roles on its own projects; the outward list still needs you.
- **Waking a worker from a scheduled run may be blocked** (T3's run-now tool needs a full-access or default caller). Mitigation: a spike checks this first. If it is blocked, workers check the board every hour on weekdays and stop at once when nothing is assigned.

### How "done" is judged
- Each acceptance criterion below has a test or a pasted run.
- `bash tools/check.sh` passes, with the new tools and tests wired in.
- One real Lite run on a test project: `setup` builds a Company, the tasks appear paused in T3, Manager assigns a test task, the worker picks it up and posts `done`.
- Definition of Done in `rules/BOTS.md` §11.

### Acceptance criteria
1. **Given** a project path and the Company preset, **when** `crew-preset.mjs` runs, **then** it prints a `crew.json` with the 13 bots, a crew entry for that project, `paused: true`, and `validate-crew.mjs` says `ok`.
2. **Given** the Starter preset, **when** it runs, **then** the output has exactly today's 5 bots and no crew entry.
3. **Given** `--client`, **when** Company runs, **then** Client update is added.
4. **Given** a valid `crew.json`, **when** `lite-bots.mjs` runs, **then** each bot gets `~/bots/<slug>/` with `SOUL.md`, `MEMORY.md`, `AGENTS.md` and `bot.json`, with no `<placeholder>` left.
5. **Given** an existing bot folder with a filled `MEMORY.md`, **when** `lite-bots.mjs` runs again, **then** `MEMORY.md` is unchanged and the run reports "kept".
6. **Given** a valid `crew.json`, **when** `lite-bots.mjs` runs, **then** `~/bots/lite-tasks.json` lists one `schedule_task` input per bot job per project, each with `enabled: false`, a unique title, absolute kit paths and no "Needs you".
7. **Given** a bot with no schedule (Fixer), **when** the task list is built, **then** it gets one paused on-demand task.
8. **Given** an invalid `crew.json`, **when** `lite-bots.mjs` runs, **then** it exits non-zero, names the error, and writes nothing.
9. **Given** an empty board, **when** Manager posts a `status` that mentions `fixer` with a new `task_id`, **then** `board.mjs open --for fixer` lists that task.
10. **Given** an open task, **when** Fixer posts `done` with that `task_id`, **then** `board.mjs open --for fixer` no longer lists it.
11. **Given** a post with an unknown type, a missing body or a body over 4000 characters, **when** `board.mjs post` runs, **then** it refuses and the file is unchanged.
12. **Given** the same `task_id` assigned twice, **when** `board.mjs open` runs, **then** the task shows once.
13. **Given** the Manager starter, **when** templates are checked, **then** its level is `work` and its soul says how it assigns work on Lite and in the fork.
14. **Given** any starter `TASK.md`, `bots-core.md` or `rules/BOTS.md`, **when** read on Lite, **then** it says to ask in the run's thread, with "Needs you" named only as the fork's inbox.
15. **Given** the `setup` skill Q9, **when** read, **then** it offers Starter, Company and Custom, recommends Company, and on stock T3 Code runs the Lite builder and creates the tasks after one "yes".

### Standards applied
- OWASP Top 10 for LLM Applications 2026: LLM01 prompt injection (board text is data), LLM06 excessive agency (Manager level raised by one step only, outward list unchanged). Source: `skills/standards/ai-agent-security.md`.
- OWASP AI Agent Security Cheat Sheet: least agency, approval gates, kill switch. Source: same sheet.
- Kit rules: GLOBAL §8 approvals, `rules/BOTS.md` §3 and §5, D48 (Lite must fully work).

## Part B: technical notes

### New files
- `tools/crew-preset.mjs` (+ test): `--preset starter|company|custom`, `--project <path>` (repeatable), `--client`, `--bots a,b,c` for custom, `--merge <existing crew.json>` to keep schedule overrides. Prints JSON to stdout. Default times from `skills/bots/SKILL.md`.
- `tools/lite-bots.mjs` (+ test): `--crew <file>`, `--bots-dir <dir>` (default `~/bots`), `--kit <dir>`, `--dry-run`. Validates with `validate-crew.mjs` first. For each bot: copies `templates/bots/{MEMORY,AGENTS,bot}.*` and the starter `SOUL.md`, appends `bots-core.md` (and `dod.md` for the four DoD starters) to `AGENTS.md`, fills placeholders. Never overwrites an existing `MEMORY.md`; other files are rewritten only if unchanged from the last render (hash in `bot.json`), otherwise reported as "edited, kept". Writes `<bots-dir>/lite-tasks.json`.
- Task source: `template.json` `schedules` (the same source the fork uses), with `crew.json` overrides by title. Lite prompt: loader (read the three bot files, plus the absolute `dod.md` path) + the schedule's job + `Project: <path>` + a time limit + "On Lite, ask in this thread". Bots with no schedule get one on-demand task (`once`, `2099-01-01`, `enabled: false`).
- Schedule mapping: `timeOfDay` → `fixed_time` with the template's `weekdays`; `everyMinutes` → `interval` `everyMs`; `off` → task made but disabled.
- `tools/board.mjs` (+ test): `post --project <slug> --from <bot> --type <t> [--mentions a,b] [--task-id id] [--reply-to id] --body <text|@file>` and `open --project <slug> --for <bot>` and `tail --project <slug> [-n 20]`. File `~/bots/board/<slug>.jsonl`, one JSON object per line (`id`, `ts`, `from`, `type`, `mentions`, `task_id`, `reply_to`, `body`). Types from `rules/BOTS.md` §5 only. Body cap 4000 characters. Append with one `appendFileSync` write per line.
- Assignment: a `status` from `manager` that mentions a worker and carries a `task_id` not seen before. Open = assigned to that bot and no `done` or `verdict` from it with the same `task_id`.

### Changed files
- `skills/setup/SKILL.md` Q9: presets, Company recommended; on stock T3 Code, run `lite-bots.mjs`, show the task list, after one "yes" look up each `projectId` with `t3_project_list`, skip titles that `list_scheduled_tasks` already has, and call `schedule_task` with `enabled: false`.
- `skills/bots/SKILL.md`: a new Lite fast path at the top of the Lite section, the 15-`TASK.md` fix, the board, Manager at Work.
- `templates/bots/starters/manager/` (`template.json`, `SOUL.md`, `TASK.md`): level `work`; assigning work through the board, waking a worker with `run_scheduled_task_now` (or the hourly fallback), and in the fork through the crew board.
- `templates/bots/starters/{fixer,tester,researcher,bug-hunter,shipper}/`: on Lite, read `board.mjs open --for <me>` first; post `done` with proof.
- `templates/bots/bots-core.md`, `rules/BOTS.md` §3 and §5: "ask the owner (Needs you in the fork; in the run's thread on Lite)"; the board file for Lite.
- All `TASK.md` that name `templates/bots/dod.md` or `skills/anti-slop/SKILL.md`: `<KIT_DIR>/...`, filled by the builder.
- `templates/bots/README.md`, `README.md`, `CHANGELOG.md`, `docs/DECISIONS.md` (D51 presets, D52 Manager at Work, D53 Lite board), `tools/check.sh`, `rules/crew.example.json` (Company example).
- `tools/check-templates.mjs` if the level or the loader rules need it.

### Spike first
Does a scheduled run's thread have `run_scheduled_task_now`, and does it work on a disabled task? Test on a throwaway task. The result picks wake-by-run-now or the hourly board check. Logged as D54.

### Failure modes
| Failure | Flow | Handling |
|---|---|---|
| Bad input | `crew.json` invalid, unknown preset, bad board post | Validate first, exit non-zero with the reason, write nothing (AC 8, 11). |
| Timeout | A worker run hangs | Every prompt carries a time limit; the task stays open on the board, and the Manager's next brief lists tasks open over 24 h. |
| Partial write | `lite-bots.mjs` stops halfway; setup stops after some `schedule_task` calls | Re-run is safe: existing files are kept or updated, and tasks already in `list_scheduled_tasks` by title are skipped. |
| Retry | `lite-bots.mjs` or setup run twice | Same output, no duplicate tasks (title check), `MEMORY.md` untouched (AC 5). |
| Duplicate | Same task assigned twice, or a worker woken twice | `open` dedupes on `task_id` (AC 12); a worker claims with a `status` before work and skips a task that already has its claim. |
| Auth lost | `schedule_task` or run-now refused by permissions | Stop, report the exact error, keep `lite-tasks.json` for a re-run; with no run-now, use the hourly fallback. |
| Abort | Owner stops setup midway, or kills a run | Created tasks are paused, so nothing runs; a re-run finishes the list. A killed worker leaves the task open; the Manager sees it. |

### Known limits after this change
- No bots on plain Claude Code or Codex alone.
- Board appends from two bots at the same moment are not locked; each line is one small write, and at most 3 bots run at once.
- Running 13 bots still means 13 T3 tasks per project in the sidebar of stock T3 Code (tasks, not threads, until a run starts).
