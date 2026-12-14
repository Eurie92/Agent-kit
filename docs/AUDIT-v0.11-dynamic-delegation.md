# Kit audit and plan v0.11: lead-first workflow and a lighter kit

Date: 2026-12-14 (first draft 2026-12-12). Status: research and plan only, nothing built. The owner picks a size (section 8) and answers section 9 before any change.

## 1. Goals

1. **Faster builds.** The lead (Opus) does the work itself. Workers start only when they save time, and then in parallel.
2. **Lighter kit.** Less text loaded in every session; dead and duplicate parts removed.
3. **No bot crew for now** (owner, 2026-12-14). Bots and crew get parked, not lost.

## 2. Research results

Three research jobs ran in parallel on 2026-12-14. Raw notes stay out of the repo; the facts below carry their sources.

### 2.1 One agent or several

| Finding | Source | Grade |
|---|---|---|
| Opus 5.5 at medium effort, 50 full-stack apps: alone 91.5%, $4.08, 20.3 min; as a team (lead plus up to 5 workers) 91.2%, $9.10, 26.6 min. At max effort the team scored +3.4 points (not significant) at 5.1x the cost and 2.3x the time. The only significant team gain in the study was GPT 6 Sol at medium (+7.3 points at 2.5x cost). | Vals AI, "Do Agent Teams Pay Off?", 2026-10-09, https://www.vals.ai/blogs/multi-agent-vibe-code-bench | primary |
| Why the Opus teams were slower: the lead wrote a contract first, then sent work out in sequential waves, and spent a median 68 agent-minutes testing after deploy against 10 for the solo agent. | same | primary |
| Multi-agent setups gained up to +81% on parallel tasks and lost 39% to 70% on sequential ones. Gains fade once a single agent already scores above about 45%. Independent agents amplified errors up to about 17x; a central lead damped them. | Kim et al., "Towards a Science of Scaling Agent Systems", arXiv 2512.08296, 2025-12-09 | primary (headline numbers via search summary) |
| Start with one agent; split by context, not by role; verification subagents are a good use. | Anthropic, "Building multi-agent systems: when and how to use them", 2026-01-23, https://claude.com/resources/articles/building-multi-agent-systems-when-and-how-to-use-them | primary |
| Parallel writers make conflicting hidden decisions; keep writes single-threaded. | Cognition, "Don't Build Multi-Agents", 2025-06-12, https://cognition.com/blog/dont-build-multi-agents | primary |
| Multi-agent systems use about 15x the tokens of a chat. | Anthropic, multi-agent research system, https://www.anthropic.com/engineering/multi-agent-research-system | primary |

Conclusion (validated): for Opus at medium effort, a team is slower and costlier with no quality gain. Several agents pay only for independent parallel parts and for read-heavy or verification jobs. This matches what the owner saw.

### 2.2 Claude Code mechanics

All from https://code.claude.com/docs/en/sub-agents.md, agent-teams.md, costs.md and https://platform.claude.com/docs/en/build-with-claude/effort.md, prompt-caching.md (primary, read 2026-12-14 by a research worker).

- A normal subagent starts a fresh context and a cold prompt cache, and reloads `CLAUDE.md`, rules and git status. All subagent tokens count toward the same usage limits.
- `Explore` and `Plan` subagents are read-only and skip `CLAUDE.md` and git status, so they cost less to start.
- A **fork** inherits the parent conversation and model and reuses the parent's prompt cache on its first request. Only its final result returns to the lead.
- Agent teams use about 7x the tokens of a normal session and keep spending until shut down.
- Effort: medium is the recommended start for agentic coding. xhigh is for long-horizon work and costs meaningfully more than high.
- Cache reads cost a small fraction of normal input. A pause longer than the cache lifetime (5 minutes by default) makes the next turn re-read the whole thread at full price.

### 2.3 Rule files and skills

| Finding | Source | Grade |
|---|---|---|
| Keep each `CLAUDE.md` under 200 lines; longer files use more context and can lower adherence. | https://code.claude.com/docs/en/memory | primary |
| `@imports` load at start with the file that imports them. They organize text but do not save tokens. Path-scoped rules and subfolder `CLAUDE.md` files load only when matching files are touched. | same | primary |
| Skills: only `name` and `description` load at start. `SKILL.md` loads on use; keep it under 500 lines. Reference files cost nothing until read; scripts cost only their output. | https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices | primary |
| Repo context files (AGENTS.md style) gave no general gain in task success and raised inference cost by over 20% on average. They helped only for non-standard practices. | "Evaluating AGENTS.md", arXiv 2602.11988 (2026-02-12, rev. 2026-09-29) | primary (abstract) |
| Codex reads at most 32 KiB of AGENTS.md text by default (`project_doc_max_bytes`). | openai/codex issue 7138 quoting the source | weak; the installer already warns at this size |

Conclusion: every always-loaded line should be a rule the agent would get wrong without it. Process detail belongs in skills or files read on demand.

### 2.4 Measured today

- Three Hydrogen research workers started together at 04:04 UTC and all three had finished by about 04:10. The 6 to 7 minute start-ups from 2026-11-24 are gone. Results were usable, with a few items marked `NOT DETERMINED`. Hydrogen stays a good fit for research.
- Not measured yet: a full build the old way against the new way (section 10).

## 3. Workflow (the first draft, confirmed by the research)

### 3.1 The gate

The lead does the work. It starts a worker only when at least one holds:

1. **Parallel.** Two or more parts that touch separate files, share no open decision, and are each worth about 10 minutes or more. One worker per part, all in one message, cap 5. The lead builds the critical-path part itself.
2. **Flood.** A wide read (about 20 or more files, many web pages, long logs) where the lead needs only the conclusion.
3. **Fresh eyes.** Advisor and auditor triggers, unchanged.
4. **Quota.** The lead's account is near its limit.
5. **Special skill.** Images.

Brief test: if writing a good brief takes about as long as the job, do the job. A long test or build run goes to a background shell in the lead's thread. "Big", "over 2 minutes" and "over 5 files" are not reasons on their own.

### 3.2 Runners

| Job | Runner |
|---|---|
| Parallel code parts that need this thread's decisions | Fork (inherits context, reuses the cache, no brief) |
| Parallel code parts that stand alone, main account tight | Claude child on the second account, Sonnet 5.5, medium |
| Read-only codebase sweep | `Explore` (skips `CLAUDE.md`, starts cheap) |
| Web research on separate topics | Hydrogen pool, medium, one job per topic |
| Mass mechanical edits, summaries | Hydrogen pool, low |
| Advisor, auditor, images | Unchanged |
| Agent teams, crews | Not used |

Review in proportion: diff stat plus tests for mechanical work, a full diff read for logic. A part that fails review once comes back to the lead.

### 3.3 Effort

- Build at medium (matches D13 and the effort docs).
- Plan at xhigh stays (D13, locked). Option for the owner: high for routine specs, xhigh only for kickoff, hard bugs and big design calls. The effort docs say xhigh costs meaningfully more than high.

## 4. Kit audit: what loads and what it costs

### 4.1 Load map

| Text | When it loads | Size now | Target |
|---|---|---|---|
| `rules/GLOBAL.md` | Every session, every non-fork Claude subagent or child | 10.0 KB, 87 lines | about 5.0 KB |
| `local/MODELS.md` (personal) | Every session | 5.6 KB | about 1.6 KB |
| `local/PREFS.md` (personal) | Every session | 1.2 KB | keep |
| Codex and Gemini global copies | Every session there | 16.3 KB each | about 8 KB (follows the trims) |
| Descriptions of the 11 kit skills | Every session | about 2.6 KB | about 2.0 KB |
| `docs/DECISIONS.md` at `boot` | Each boot. The skill says "headings", but the file is one table, so all of it is read | 13.2 KB in the kit | Read only Open rows |
| `rules/BOTS.md` for the Definition of Done | Each `feature` and `ship` | 9.0 KB to reach a 1.1 KB section | Own 1.1 KB file |

Always-loaded kit text drops from about 16.8 KB (about 4,200 tokens) to about 7.8 KB (about 2,000 tokens) per session and per child. That saves a few thousand tokens a session and cuts the rule count the model must follow. The workflow change in section 3 saves far more; the trim keeps it from growing back.

### 4.2 `rules/GLOBAL.md` section by section

| Section | Bytes | Action | After |
|---|---|---|---|
| §1 Talk | 1,005 | Shorten; the chat-language detail stays in PREFS | 600 |
| §2 Start of work + §11 Handoff | 481 | Merge into one "Threads" section | 300 |
| §3 Size the task | 849 | Shorten | 600 |
| §4 Delegation | 2,533 | Replace with the gate (3.1). Account-switch steps move to the on-demand brief README | 1,000 |
| §5 Tests, §6 Proof, §7 Blocked, §8 Git, §9 Decisions | 2,379 | Keep; small wording cuts | 1,900 |
| §10 Lessons | 793 | Two lines; the entry format moves to the `handoff` skill | 300 |
| §12 Skills and standards | 394 | Keep; shorten | 300 |
| §13 Bots and crew | 963 | Move to the parked bots files | 0 |
| Total | 10,044 | | about 5,000 |

### 4.3 `local/MODELS.md` (personal, not tracked) and `rules/MODELS.example.md`

- Keep: the routing table and lead effort.
- Move to `templates/briefs/README.md` (read only when starting a worker): the account-pool steps and T3 host notes (about 2.4 KB).
- Remove: the three "user choice" history sections (about 1.1 KB). Their facts already live in `local/routing.json` and DECISIONS.

### 4.4 Skills

- `bots` (19.7 KB): parked with the crew (section 6).
- `setup` (14.8 KB): rarely run. Hardened only: split the interview from its reference tables.
- Long descriptions (`bots` 399 B, `setup` 378 B, `anti-slop` 292 B): trim to 250 B or less.
- Three skills delegate by size: `client` step 2 and `ship` step 5 ("delegate long runs to Bulk") and `handoff` step 6 (codebase map). Change them: long runs go to a background shell, the map goes to `Explore`.
- Four send research or parallel parts to workers (`kickoff` step 5, `playbooks`, `standards`, `feature` step 5). That fits the gate; only their GLOBAL §4 wording needs a check.
- `standards` (87 KB library) and `playbooks`: loaded per field or type on demand. Keep.
- `anti-slop`: runs a script, so it costs only its output. Keep; `feature` step 7 uses it.

## 5. Dead and duplicate items

| Item | What it is | Action |
|---|---|---|
| `Microsoft/Windows/PowerShell/ModuleAnalysisCache` | A PowerShell cache file committed by mistake in 076400a (v0.8). No user paths found in it. | Delete; add `Microsoft/` to `.gitignore` |
| `.gitignore` lines for "Fullstack Audit" atlas files and `scripts/benchmark-*.ts` | Uncommitted lines another tool added; none of those paths exist in this kit | Do not commit them; the owner discards them (`git checkout .gitignore`) |
| Definition of Done in `rules/BOTS.md` §11 and `templates/bots/dod.md` | Same text twice | One file, `rules/DONE.md` |
| Account-switch steps in GLOBAL §4 and `local/MODELS.md` | Same steps twice, both always loaded | One copy, on demand |
| Boot and save in GLOBAL §2 and §11 | Same pointer twice | Merge |
| `docs/SPEC-v0.7` to `SPEC-v0.10` (96 KB), `docs/PLAN.md` (finished v0.10 plan) | Shipped work | Move to `docs/archive/`; reset PLAN |
| STATE "Next" items 1 to 4 (Lite bot run, fork R8.9.4, crew.json) | Moot once bots are parked | Rewrite at save |

Out of scope: the uncommitted `skills/playbooks/console.md`, `skills/standards/cpp.md` and their index lines are someone's work in progress. Leave them alone.

## 6. Bots and crew: park them

Not dead code: the bots and crew work and are tested. They are unused now and make the kit heavier to read, install and maintain.

What would leave `main`: `skills/bots`, most of `rules/BOTS.md` (DoD moves to `rules/DONE.md`), `templates/bots/` (133 KB, 15 starters), `tools/` board, crew-preset, lite-bots, improver, render-bot-template, validate-bot-templates, validate-crew, validate-improver and their 8 tests, the crew and improver schemas and examples, the bot rendering in both installers and their tests, `setup` question 9 and GLOBAL §13. `anti-slop` and `slop-scan.mjs` stay.

| Option | What | Cost | Note |
|---|---|---|---|
| **A. Park (recommended)** | Tag `v0.10.0` on today's `main`, then remove the list above from `main`. Bring it back from the tag when wanted. | about 1.5 h, inside Balanced | Smallest kit. Public users lose bots on `main`; CHANGELOG says where they went. |
| B. Off by default | Keep the files; the installer skips bots and `setup` defaults to none. | about 30 min | Repo stays as heavy; little token gain. |
| C. Keep as is | Nothing | 0 | Only the `bots` description (about 100 tokens) loads each session. |

## 7. Changes by file (Balanced)

| File | Change |
|---|---|
| `rules/GLOBAL.md` | Section 4.2 trims, the gate in §4, §13 removed |
| `local/MODELS.md`, `local/routing.json` (personal) | Section 4.3; implementation role per D56 |
| `rules/MODELS.example.md`, `rules/routing.example.json` | Same shape for new users |
| `templates/briefs/README.md` | Brief test, runner table and the account-switch steps |
| `rules/DONE.md` (new) | Definition of Done; `feature`, `ship` and `audit` point here |
| `client`, `ship`, `handoff`, `feature` (4.4) | Point to the gate; long runs go to a background shell |
| `skills/handoff` | Boot reads only Open decisions; holds the lesson entry format |
| Bots and crew files (section 6) | Removed after the tag (option A) |
| `install/install.ps1`, `install/install.sh` and their tests | Drop bot rendering (project rule 3) |
| `tools/check.sh` | Drop the parked tools' lines |
| `.gitignore` (add `Microsoft/`), `Microsoft/` | Section 5 |
| `docs/archive/`, `docs/PLAN.md`, `docs/STATE.md` | Archive old specs; reset PLAN; rewrite STATE |
| `README.md`, `CHANGELOG.md` | New workflow, lighter kit, where the bots went |
| `docs/DECISIONS.md`, `docs/LESSONS.md` | D55 to D59; the lesson in section 11 |

## 8. Size options

| Size | Scope | Time |
|---|---|---|
| Minimal | Workflow only: GLOBAL §4 and §13, personal routing, junk file and `.gitignore`, DECISIONS, LESSONS. | about 1 h |
| **Balanced (recommended)** | Minimal plus the full trim (sections 4 and 5), `rules/DONE.md`, the skill fixes in 4.4, park bots (option A), installers and tests, README and CHANGELOG, and one before/after timing run. | about 3 to 4 h |
| Hardened | Balanced plus a size check in `check.sh` that fails when always-loaded rules pass 8 KB (with its test), the `setup` split, superseded DECISIONS rows moved to an archive, and a small delegation log. | about 6 to 8 h |

Balanced is recommended: it does both goals in one pass. Minimal leaves the kit as heavy as today. Hardened adds guards that are worth it only if the kit starts growing again.

## 9. Decisions for the owner

| # | Decision | Touches | Proposal |
|---|---|---|---|
| D55 | Delegate by the gate (3.1), not by size | Revises D2 (locked) | Approve |
| D56 | Implementation default is the lead. Parallel code goes to forks, or Sonnet on the second account when the main one is tight. Hydrogen keeps research and bulk. | Revises D35 (locked); uses more of the main account (D21) | Approve |
| D57 | Park bots and crew: option A, B or C (section 6) | Revises D34, D36 to D44 and D51 to D54 in part (locked) | A |
| D58 | Plan effort: keep xhigh for every spec, or high for routine specs and xhigh for kickoff, hard bugs and big calls | D13 (locked) | Your call; high saves tokens on routine specs |
| D59 | Thresholds: parallel cap 5, about 10 minutes per part, about 20 files for a flood, one failed review returns a part to the lead, always-loaded rules at 8 KB or less | New | Decided on delegation; change in GLOBAL §4 |

## 10. Acceptance criteria and proof

- Given a feature in one area with steps in order, when the lead builds it, then no worker starts.
- Given a full test run and no other work, when it starts, then it runs in a background shell in the lead's thread.
- Given an approved plan with three independent modules, when the build starts, then the lead starts two or three workers in one message and builds the remaining part itself.
- Given a worker part that fails review once, when the lead reviews it, then the lead finishes it.
- Given a new Claude session, when the kit rules load, then `rules/GLOBAL.md` plus `local/MODELS.md` plus `local/PREFS.md` total 8 KB or less (`wc -c`).
- Given the parked bots, when `bash tools/check.sh` and both installer tests run, then all pass.
- Given `git ls-files`, then no path starts with `Microsoft/`.
- Timing: one real task before and after (wall time, workers started, revision rounds). Target: the build phase is no slower than Opus at medium alone.

## 11. Lesson entry (added at build time)

```
## 2026-12-12 Size-based delegation made the work slower
User's words: "IDK why my current workflow is so slow when Im using subagent rather than opus is making the plan and implementation"
What was wrong: the build phase went to Hydrogen workers by size. Each hop cost a brief, a cold start, a review and often a revision round, while the lead waited. Opus at medium effort alone finished sooner.
Why it got through: the 2026-11-27 fix turned "may delegate" into "must delegate" for any run over 2 minutes or read over 5 files, with no check that delegation saved time.
Fix (instruction): GLOBAL §4 delegates by a gate (parallel, flood, fresh eyes, quota, special skill) and the brief test; long runs go to a background shell.
```
