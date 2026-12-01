<div align="center">

# Agent-kit

**One set of rules and skills for your AI coding agents.**
Claude Code, Antigravity (Gemini) and Codex all follow the same workflow, from a new idea to a published release.

[![CI](https://github.com/Eurie92/Agent-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/Eurie92/Agent-kit/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Eurie92/Agent-kit?sort=semver)](https://github.com/Eurie92/Agent-kit/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Windows | macOS | Linux](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)

[Install](#install) · [Daily use](#daily-use) · [Client work](#client-work) · [How it works](#how-it-works) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

</div>

---

## Why

Every agent tool has its own rule files, and every thread starts from zero. Agent-kit gives all of them **one shared playbook**:

| | |
|---|---|
| ⚡ **No ceremony on small jobs** | A bug or tweak gets done right away, with a failing test or a screenshot as proof. |
| 📐 **Process only when it pays** | Real features get a scope pick, a short spec, a plan, then proof. |
| 🧠 **Memory in files, not chat** | Say `save` at the end, `boot` in the next thread. Threads stay short and cheap. |
| 🔍 **Outside review** | High-stakes work gets audited by a model from another vendor before it ships. |
| 🤝 **Client work, end to end** | Brief, proposal, design approval, UAT sign-off and handover, each with a gate. |
| ✋ **You stay in control** | Nothing merges to main, deploys or publishes without your "yes". |
| 🧩 **Yours, not ours** | Your models, accounts and chat style live in git-ignored `local/` files. |

## Install

You need **git**, **Node.js 18+** (for the routing, crew and bot-template tools; no packages), plus Windows PowerShell 5.1+ (Windows) or bash (macOS, Linux; the macOS default bash 3.2 works). No admin rights.

You do **not** need T3 Code or any fork. Rules, skills, routing and the `save`/`boot` flow work in Claude Code, Antigravity and Codex on their own. T3 Code adds worker threads on other accounts and scheduled bots (see [Bots](#bots)).

### Option 1: let your agent do it (recommended)

Open Claude Code, Antigravity or Codex and say:

> Install Agent-kit from https://github.com/Eurie92/Agent-kit. Follow its INSTALL.md.

The agent clones the kit to `~/Desktop/Agent-kit` and runs the **`setup`** interview:

1. Reads your existing global rules and skills, and reports any clashes.
2. Asks one question at a time: tools, models and accounts, routing, auditor, chat style, effort, your own always/never rules.
3. Writes your answers to `local/MODELS.md` (for you and your agents), `local/routing.json` (the same routing, for tools) and `local/PREFS.md`.
4. Runs the installer as a dry run, shows you the result, then installs and checks it.

Change your answers any time: say `setup`.

### Option 2: by hand

<details>
<summary><b>Windows (PowerShell)</b></summary>

```powershell
git clone https://github.com/Eurie92/Agent-kit "$HOME\Desktop\Agent-kit"
cd "$HOME\Desktop\Agent-kit"
mkdir local
copy rules\MODELS.example.md local\MODELS.md   # edit: pick a preset, set your models
copy rules\routing.example.json local\routing.json   # optional: same routing for tools; keep in sync with MODELS.md
notepad local\PREFS.md                          # chat style and personal rules (format in skills/setup/SKILL.md)
powershell -ExecutionPolicy Bypass -File install\install.ps1 -DryRun   # preview
powershell -ExecutionPolicy Bypass -File install\install.ps1           # install
```
</details>

<details>
<summary><b>macOS / Linux (bash)</b></summary>

```bash
git clone https://github.com/Eurie92/Agent-kit ~/Desktop/Agent-kit
cd ~/Desktop/Agent-kit
mkdir -p local
cp rules/MODELS.example.md local/MODELS.md   # edit: pick a preset, set your models
cp rules/routing.example.json local/routing.json   # optional: same routing for tools; keep in sync with MODELS.md
nano local/PREFS.md                          # chat style and personal rules (format in skills/setup/SKILL.md)
bash install/install.sh --dry-run            # preview
bash install/install.sh                      # install
```
</details>

| Option | Windows | macOS / Linux |
|---|---|---|
| Preview only | `-DryRun` | `--dry-run` |
| Some tools only | `-Harness claude,gemini` | `--harness claude,gemini` |
| Remove everything it added | `-Uninstall` | `--uninstall` |

> [!NOTE]
> Keep the kit at `~/Desktop/Agent-kit`; the rules and skills point there. The installer stops without changing anything if `local/MODELS.md` or `local/PREFS.md` is missing, and backs up every file it touches to `~/.agent-kit-backups/`.

## Daily use

Open a new thread in any project and talk normally. These words steer the flow:

| You say | What happens |
|---|---|
| `boot` | The agent reads the project's `AGENTS.md` and `docs/STATE.md` and picks up where you left off. Missing? It offers to create them. |
| *"fix the login bug"* | Small job: it writes a failing test, fixes it, shows the test passing. |
| *"add dark mode"* | Real feature: you pick **minimal / balanced / hardened**, approve a short spec, then it plans, builds and proves it. |
| `/kickoff` or `kickoff` | New project: brainstorm, stack research, spec, design, plan, scaffold. |
| `client` | Work for a paying client: brief, proposal, kickoff, design approval, build with demos, QA check, UAT sign-off, ship, handover. |
| `slop` or `anti-slop` | Checks a diff for AI slop in code, UI and writing (fake tests, stub markers, filler words, template UI) and says what to fix. Agents run it on their own diff before a pull request. |
| `audit` | A model from another vendor reviews the spec, plan or diff. It reports; it never edits. |
| `ship` | Release gate: checklist, secrets scan, audit for high-stakes work, then waits for your "yes". |
| `save` | Writes progress to `docs/STATE.md` so the next thread can `boot`. Use it at the end of a session. |
| `setup` | Change your models, auditor, chat style or personal rules. |

**A typical session**

```text
you:    boot
agent:  Read STATE: last done = checkout page; next = email receipts.
you:    add email receipts
agent:  Non-trivial. Pick: minimal (~1 h) / balanced (~3 h, recommended) / hardened (~1 day).
you:    balanced
agent:  Spec Part A: ... approve?
you:    yes
agent:  ...builds on feat/email-receipts... tests: 14 passed. Pushed.
you:    save
```

## Client work

Say `client` when someone pays you to build an app or website. The `client` skill runs nine phases, and each one ends at a gate:

```mermaid
flowchart LR
  A["1 Intake<br/>BRIEF"] --> B["2 Proposal<br/>3 packages"] --> C["3 Kickoff<br/>spec + plan"] --> D["4 Design<br/>tokens + screens"]
  D --> E["5 Build<br/>staging + demos"] --> Q["6 QA check<br/>our overall check"] --> F["7 UAT<br/>client sign-off"] --> G["8 Ship<br/>live"] --> H["9 Handover<br/>access + training"]
```

| Phase | Who approves | File |
|---|---|---|
| Intake | Client confirms the brief | `docs/client/BRIEF.md` |
| Proposal | Client picks a package, signs, pays the deposit | `docs/client/PROPOSAL.md` |
| Kickoff | You approve spec Part A | `docs/SPEC.md`, `docs/PLAN.md` |
| Design | Client approves the key screens (375 px and 1280 px) | `docs/design/` |
| Build | You review each weekly demo on staging | feature branches |
| QA check | Every row passes, then you OK sending it to the client | `docs/client/QA.md` |
| UAT | Client signs off | `docs/client/UAT.md` |
| Ship | Your "yes" in `ship` | live URL |
| Handover | Client gets access, guide and training | `docs/client/HANDOVER.md` |

- **Good-looking by design, not by luck.** Phase 4 builds a design system from the client's logo and brand (color, type, spacing, radius) and the 3-5 key screens with realistic content, before any feature code. It follows three standards sheets: `ui-visual-design.md` (tokens, type, color, motion, what to avoid), `web-production.md` (responsive, speed, SEO, launch checks) and `product-quality.md` (forms, state, security, payments).
- **Checked before the client sees it.** Phase 6 is our overall check on staging: every acceptance criterion, tests, design match, phones and browsers, speed, accessibility, forms and security, each with proof. Zero open fails before UAT.
- **You set the prices.** The agent never invents a rate.
- **Scope stays signed.** New wishes after the proposal become change requests.
- **No secrets in the repo.** Client logins and member data never go into files; `HANDOVER.md` says where each account is held, not the password.

Templates live in `templates/client/`.

## Bots

Say `bot` when you want an agent that works without being asked each time: a nightly save, a review of every new pull request, a daily client update. A bot is a named agent with its own folder (`SOUL.md` who it is, `MEMORY.md` what it learned, `AGENTS.md` its rules, `bot.json`). It wakes on a schedule or a signed webhook, does one job and reports in a normal thread.

| Where you run | What you get today |
|---|---|
| Claude Code, Codex or Antigravity alone | No bots yet. Do the job by hand or with a one-off worker and a brief card from `templates/briefs/`. |
| Stock T3 Code (**Lite**) | A scheduled task (`schedule_task`) whose prompt loads the bot folder. No fork needed. Setup is by hand for now: copy the folder, fill the placeholders, paste the starter's `TASK.md` input. |
| A private T3 Code fork with a Bots feature (**Full**) | A Bots page with levels, a **Needs you** inbox and **Set up from Agent-kit**, which reads `local/crew.json`. The fork is not in this kit, and any build you share must be rebranded away from "T3 Code". |

- Safe defaults: owner only, Ask first, no outward action without your "yes", a kill switch you test. Every bot starts paused with schedules off.
- **15 starters** in `templates/bots/starters/`: Manager, Reviewer, CI fixer, Bug hunter, Shipper, Saver, Janitor, Client update, Deps, Guard, Anti-slop, and the crew roles Fixer, Tester, Researcher and Improver (opt-in).
- **Anti-slop** checks each pull request for AI slop with `tools/slop-scan.mjs` (no dependencies, runs nothing from the repo, so it is safe on a fork pull request), installed project tools on trusted pull requests, and one read with the `anti-slop` checklists. It keeps one comment per pull request.
- **Improver** (opt-in) makes one small change per try. `tools/improver.mjs` runs the score from the project's approved `improver.json` (schema `schemas/improver.schema.json`) and keeps the change only if the score got better and the full tests pass; otherwise it undoes it.
- **Set it all up at once (Full only).** `setup` asks which bots each project wants and writes git-ignored `local/crew.json`; the installer renders the templates into `~/.t3` and `~/.t3noir`. Only the fork reads them; stock T3 Code ignores both.
- **Work like a team.** `rules/BOTS.md` holds the stages with owners and gates, one Definition of Done, bot manners (quiet when green, one comment per PR) and crew rules.

**Rosters.** `setup` offers three presets per project: **Company** (13 bots, recommended: Manager, Saver, Fixer, Tester, Reviewer, Researcher, Guard, Deps, Anti-slop, CI fixer, Bug hunter, Janitor, Shipper; Client update for client work), **Starter** (Saver, Reviewer, Guard, Deps, Anti-slop) or **Custom**. On stock T3 Code, `setup` builds every bot folder and paused scheduled task for you after one "yes" (`tools/crew-preset.mjs`, `tools/lite-bots.mjs`). The Manager hands out work through a shared board file (`tools/board.mjs`) and wakes the worker; workers have no timer of their own.

**Known limits:**
- "Needs you" is the fork's inbox. On Lite a bot asks in its own run thread.
- Board writes from two bots at the same moment are not locked (each post is one small append; at most 3 bots run at once).
- Company adds about 20 scheduled tasks per project to stock T3 Code's task list.

See `skills/bots/SKILL.md`.

## Images

Optional. App icons, logos, illustrations and mascots go to the `image` role: a Codex child signed in with ChatGPT. It never falls back to another model; without Codex, the lead leaves a marked placeholder. Files land in `assets/images/`, with every prompt logged in `assets/images/PROMPTS.md`. Small UI icons come from the project's icon library. Turn it on with `setup`; sizes and rules are in `skills/standards/visual-assets.md`.

## How it works

```mermaid
flowchart LR
  K["Agent-kit repo<br/>rules · skills · templates"] --> I{{"installer"}}
  L["local/<br/>your models + prefs"] --> I
  I --> C["Claude Code<br/>~/.claude"]
  I --> G["Antigravity<br/>~/.gemini"]
  I --> X["Codex<br/>~/.codex · ~/.agents"]
  C & G & X --> P["Any project<br/>AGENTS.md + docs/STATE.md"]
```

- **Rules** (`rules/GLOBAL.md` + your `local/` files) load in every thread, so they stay short.
- **Skills** load only when a task needs them: `setup`, `kickoff`, `client`, `feature`, `handoff`, `ship`, `audit`, `playbooks`, `standards`, `bots`, `anti-slop`.
- **Project facts** live in each project's `AGENTS.md` and `docs/` (templates in `templates/project/`).

**Model layers.** Pick a preset in `rules/MODELS.example.md`; yours lives in `local/MODELS.md`, with a machine-readable copy in `local/routing.json` (see [Routing file for tools](#routing-file-for-tools)). A lead model works in your thread and does small jobs itself. It hands parallel, bulk or research work to cheaper workers, asks an advisor model on rare hard calls, and can send high-stakes work to an optional outside auditor.

**Orchestration.** The lead model is the orchestrator. It talks to you, splits the work, hands parts to worker threads, and reviews every result before it is used. There is no separate orchestrator program; it is the rules plus your harness:

```mermaid
flowchart LR
  U["You"] <--> L["Lead (orchestrator)<br/>your thread"]
  L -- "brief" --> W1["Implementation worker"]
  L -- "brief" --> W2["Bulk worker<br/>tests · lint · mass reads"]
  L -- "brief" --> W3["Researcher"]
  L -. "hard call" .-> A["Advisor"]
  L -. "gate" .-> AU["Auditor (optional)"]
  W1 & W2 & W3 -- "pass/fail · errors · files" --> L
```

1. `rules/GLOBAL.md` §4 says when to delegate: independent parts that can run in parallel, research beyond a couple of searches, full test or lint runs, reading more than about 5 files, and audits at gates. Small work stays with the lead.
2. `local/MODELS.md` says which model does each layer and on which account (`local/routing.json` says the same to tools).
3. The harness runs the workers. **In T3 Code** the lead calls `delegate_task`, which opens a child thread on any provider or account you set up (for example `providerInstanceId: "claudeTeam2"` for a second Claude account), runs independent jobs in parallel and returns each result to the lead. **In Claude Code alone** it uses native subagents. Each worker gets a written brief, does one job, and returns pass or fail, errors and files touched. Brief cards for each worker job are in `templates/briefs/`. Every check in a report gets a status word: `PASS`, `FAIL`, `HOLD`, `NOT TESTED` or `NOT DETERMINED`; a check that did not run never reads as a pass.
4. The lead reviews every worker result. Weak results go back or up one layer (GLOBAL §4), never straight to you.

Headless runs (`claude -p`, scripts) have no T3 tools, so they fall back to native subagents or do the work in one thread.

Orchestration is for big work. On a build a strong lead finishes in under about 15 minutes, the lead keeps everything itself, by design: a worker costs a brief and a review.

### Routing file for tools

`setup` writes `local/routing.json` next to `local/MODELS.md`, from the same answers, and rewrites both on every change. Tools such as T3 Code read the JSON instead of parsing the Markdown table, to pick a model per role (lead, implementation, bulk, researcher, auditor or verifier) and to honor rules like "no Gemini".

- **Where tools look.** `$AGENT_KIT_HOME/local/routing.json` if the `AGENT_KIT_HOME` environment variable is set, otherwise `~/Desktop/Agent-kit/local/routing.json`. With no file, a tool uses its own defaults.
- **Shape.** `version`, `updatedAt`, `roles` (each `{ provider, model, effort?, runsOn?, providerInstanceId?, pool? }`), optional `leadEffort`, `excludedModels`, `excludedProviders`, `fallback` and `pools`. Schema: [`schemas/routing.schema.json`](schemas/routing.schema.json). Example: [`rules/routing.example.json`](rules/routing.example.json).
- **Check it.** `node tools/validate-routing.mjs` validates the example and your `local/routing.json` (Node 18+, no packages). `bash tools/check.sh` runs it too. The file holds labels only, never tokens or keys, and stays git-ignored.
- **Several accounts on one provider.** List them as a pool (for example five Antigravity accounts running Gemini 4 Hydrogen workers). Before each delegation the lead runs `node tools/next-account.mjs <role>`, which prints the account, model and options to use. When a worker fails on a usage limit, `--spent <id> <role>` marks that account and prints the next one: the rest of the pool, then the pool's `whenEmpty` account, then `fallback`. Spent accounts are kept in `local/account-state.json` until they reset, and new accounts on the same driver join on their own (`addNew`). `--status` lists them all.
- **A fallback for one role.** A pool can hold a single account. Give the advisor a one-account pool whose `whenEmpty` is another vendor (for example a Codex model), and the advisor moves there when its own account is out, before the shared `fallback`. Details: [`rules/MODELS.example.md`](rules/MODELS.example.md#account-pools-several-accounts-for-one-provider).

<details>
<summary><b>Where the installer writes</b></summary>

| Tool | Rules | Skills |
|---|---|---|
| Claude Code | `@` imports of `rules/GLOBAL.md`, `local/MODELS.md`, `local/PREFS.md` in `~/.claude/CLAUDE.md` | links in `~/.claude/skills/` |
| Antigravity | a copy of those three files in `~/.gemini/GEMINI.md` | copies in `~/.gemini/config/skills/` (it does not follow links there) |
| Codex | a copy of those three files in `~/.codex/AGENTS.md` (32 KiB cap) | links in `~/.agents/skills/` |

- Links are directory junctions on Windows and symlinks on macOS and Linux.
- The installer writes only between `agent-kit:start` and `agent-kit:end` markers and updates that block in place. Your own lines stay.
- Broken markers, or a skill folder with the same name that is not the kit's: skipped with a warning.
- Skills removed from the kit are unlinked on the next run.
- Antigravity's skill copies are rebuilt from the kit (after a backup). Edit the kit, not the copies.
- After editing the kit, re-run the installer: Gemini and Codex hold copies.
</details>

<details>
<summary><b>Using Antigravity inside T3 Code</b></summary>

T3 Code runs Antigravity with a private Gemini home and links in only the skills folder. There it loads skills but no rule files: not the global ones (tested: `GEMINI.md` in the home root, `config/GEMINI.md`, `config/rules/`) and not the project's `AGENTS.md` or `.agents/rules/`. So the `handoff` skill's `boot` step and each project's `AGENTS.md` tell the agent to read the kit rules itself when they are missing. **In T3, start every Antigravity thread with `boot`.**
</details>

<details>
<summary><b>Repo layout</b></summary>

```text
INSTALL.md              instructions for an agent installing the kit
rules/
  GLOBAL.md             always-on rules for every project and tool
  MODELS.example.md     model layers and routing presets
  routing.example.json  example of local/routing.json
schemas/
  routing.schema.json   JSON Schema for local/routing.json
  crew.schema.json      JSON Schema for local/crew.json
  improver.schema.json  JSON Schema for a project's improver.json
local/                  your settings, git-ignored (written by setup)
skills/
  setup/                interview → local/ → install → verify
  kickoff/              idea → research → spec → design → plan → scaffold
  client/               brief → proposal → design → QA → UAT → handover
  feature/              scope pick → spec → plan → build → proof
  handoff/              save / boot through docs/STATE.md
  ship/                 pre-publish gate
  audit/                outside review by another vendor's model
  playbooks/            per project type: web, bot, extension, app, ...
  standards/            proven standards per field, cited in specs
  bots/                 named agents on a schedule or webhook (Lite and Full)
  anti-slop/            slop checklists for code, UI and writing
templates/project/      AGENTS.md + docs (STATE, SPEC, PLAN, DECISIONS, LESSONS, RESEARCH)
templates/client/       BRIEF, PROPOSAL, QA, UAT, HANDOVER for client work
templates/bots/         SOUL, MEMORY, AGENTS, bot.json + 15 starter bots
templates/briefs/       brief cards for workers: research, implementation, bulk, review, audit
install/                install.ps1, install.sh and their tests
tools/check.sh          repo checks (also run by CI)
tools/check-markdown.mjs     code fences and relative links in Markdown (and its test)
tools/check-frontmatter.mjs  skill frontmatter (and its test)
tools/check-templates.mjs    starter and brief structure, template souls in sync (and its test)
tools/validate-routing.mjs   checks routing JSON against the schema (and its test)
tools/next-account.mjs       picks a worker's account from a pool, skips spent ones (and its test)
tools/improver.mjs           Improver keep-or-undo by score: baseline, try, status (and its test)
tools/slop-scan.mjs          slop scan of added lines in a diff (and its test)
docs/                   this kit's own spec, plan, decisions and lessons
```
</details>

## FAQ

<details>
<summary><b>Do I need all three tools?</b></summary>

No. Install for the ones you use: `--harness claude` (or `-Harness claude` on Windows). `setup` asks and does this for you.
</details>

<details>
<summary><b>Will it overwrite my own CLAUDE.md / GEMINI.md / AGENTS.md?</b></summary>

No. It only manages the block between its markers, keeps everything else byte for byte (line endings too), and backs up the file first. `--uninstall` removes only what it added.
</details>

<details>
<summary><b>I only have one AI vendor. Does the audit still work?</b></summary>

Yes. With no outside auditor, `audit` has the advisor model review in a fresh context. It is weaker than a second vendor, but better than self-review.
</details>

<details>
<summary><b>How do I update?</b></summary>

`git pull` in the kit folder, then re-run the installer. Your `local/` files are never touched by updates.
</details>

## Why it is built this way

- **Short rules, lazy skills.** Rules load into every prompt, so they stay small. Skills load only when needed.
- **Size the task first.** Most work is small. A spec for a one-line fix wastes time and tokens.
- **Another vendor reviews.** A model is a weak judge of its own work.
- **Files beat long threads.** A thread that auto-compacts loses detail and costs more each turn. `save` writes a 60-line state file; a fresh thread `boot`s from it.
- **`local/` for taste.** Shared rules stay the same for everyone. Your choices stay on your machine, so updates never overwrite them and sharing never leaks them.

## Contributing

New playbooks, standards sheets, installer fixes and clearer rules are all welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md). CI runs the repo checks and both installers' tests on Windows, macOS and Linux for every pull request.

## Credits

Much of the rule set is adapted, in our own words, from [Aedwon's agent workflow](https://aedwon.site/workflow): the talk rules, the org chart and escalation path, the top-down spec flow, scope sizes, the standards library, decision records, proof before done, the outside audit and the lessons process. Thanks, Aedwon.

The UI standards sheets draw on [Emil Kowalski's skills](https://github.com/emilkowalski/skills) (MIT), [Impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0), [ui-skills](https://github.com/ibelick/ui-skills) (MIT) and a web developer friend's production checklist, rewritten in our own words and checked against WCAG 2.2, web.dev and OWASP.

Some v0.9 ideas (status words, brief cards, sharper starter jobs) came from reading [agency-agents](https://github.com/msitarzewski/agency-agents). Only concepts were taken; the text is our own, checked against primary sources.

Where this kit differs: a `setup` interview writes each user's own models and chat style; merging to main needs the user's OK; bugs skip the spec flow; the `save`/`boot` handoff comes from another friend's setup; the outside auditor is optional and runs async.

## License

[MIT](LICENSE)
