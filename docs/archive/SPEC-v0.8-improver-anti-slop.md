# Spec (draft): Improver v2 and the Anti-slop bot (kit v0.8.0)

Status: **approved 2026-11-29 with every recommendation (Q1 to Q13); plan in `docs/PLAN.md`; built on `feat/v0.8-improver-anti-slop` (tasks 1 to 8), proof and audit next.** Spike answers (task 1) are folded into `skills/anti-slop/SKILL.md`: knip has no changed-files flag, so its JSON is filtered by file; jscpd scans the whole repo and keeps clones that touch a changed file; impeccable has `detect --json`. Written from three read-only research jobs (Gemini 4 Hydrogen, 2026-11-29): hill-climbing code loops, AI slop in code, and AI slop in UI and writing. The owner plans to add more bots to v0.8.0 after the T3 Noir update; they go in "More bots (owner to add)" before the build starts.

## Part A: plain language (owner approves this part)

### What the owner asked (2026-11-29, Taglish, verbatim, then translated)

- "una yung bot hill climb so basically siya yung nag iimprove ng app natin like kunware pag twick siya ng code tapso pag nag fail revert then pag success I commit? tama ba ganon yon diba? ikaw na bahala mag research ka nalang" → First, the hill-climb bot. It improves our app: it tweaks code, reverts when it fails and commits when it succeeds. Is that right? Research it.
- "isa pang bot is yung bot ANTI AI SLOP may mga repo naman na sikat sa github then yung mga naka lagay den sayo at mga binigay ko research mo nalang den ito" → Another bot: Anti AI slop. Research the popular GitHub repos, what the kit already has and the sources the owner gave.
- "pleaes no implementation plan mo ulit to issasama nana tin to sa release tag v0.8.0 plan mo muna" → No build yet. Plan it for the v0.8.0 release.

### Short answer: yes, that is hill climbing

The loop: measure a score, make one small change, measure again, keep the change if the score got better and the tests pass, undo it if not, repeat. The kit already has this bot. It is the **Improver**, approved in the fork's R8 plan and shipped as a starter template in v0.7.0. It is opt-in and runs only after a merge.

The simple version has three known traps. v0.8.0 fixes them:

1. **Noise.** Timing scores jump between runs, so one lucky run looks like a gain. Fix: measure several times, use the median, and require a minimum gain.
2. **Cheating (Goodhart's law).** An agent chasing a score finds shortcuts. It weakens a test, mutes a lint rule, deletes a feature no test covers, or edits the score script. Fix: a plain script, not the AI, measures and decides keep or undo. It rejects any change to protected files and any new lint or type suppression.
3. **Bloat.** Many tiny gains, each adding code, leave the app harder to read. Fix: a simplicity rule. A small gain that adds a lot of code is dropped. A change that deletes code without hurting the score is kept.

### Where things stand today

1. **Improver.** A starter template (`templates/bots/starters/improver/`) and four lines in `rules/BOTS.md` §6. It measures once. It has no minimum gain, no protected-file check beyond "never relax tests", no try log, no size limit per change and no rule against bloat. The AI itself reads the score and decides. The fork's plan (R8.5.2) adds an owner-approved score command that the app runs, with the score command and the tests on a write-deny list. That is not built yet.
2. **Anti-slop.** `skills/standards/ui-visual-design.md` lists UI slop tells (sources: impeccable and ui-skills). The kit has no list for code slop or writing slop, and no bot checks for any of them. The Reviewer checks logic bugs, tests and the Definition of Done. The Guard checks security. The Janitor cleans branches and temp files. None of them looks for slop.

### Outcome

1. **The Improver climbs safely.** The owner approves one score per project in a small file, `improver.json`. A kit script, `tools/improver.mjs`, measures the baseline, checks every try and decides keep or undo. The AI only proposes the change. Every try is logged. Kept changes reach the owner as one pull request, checked by the Reviewer.
2. **A new Anti-slop bot** checks what AI agents changed before it lands, in three lanes: code, UI and writing. Plain tools run first. The AI reads only the changed lines. The bot posts one comment per pull request, edits it on each push, and stays quiet when the change is clean.
3. **Slop is stopped earlier.** A new `anti-slop` skill holds the three checklists. The lead, the Fixer and the `feature` skill run its quick check on their own diff before they open a pull request. The bot is the safety net.
4. **The two bots help each other.** Slop counts from plain tools (unused exports from knip, duplicated lines from jscpd) make good Improver scores, so the Improver can climb them down.

## Research (2026-11-29)

### Hill climbing: what proven loops do

| Loop | How it measures | Keep or undo | Stops | Lesson for us |
|---|---|---|---|---|
| Karpathy `autoresearch` | A fixed 5-minute run; reads one number from a read-only script | Commits first, `git reset` when not better | Never; runs until a human stops it | Protect the scorer. Log every try in a table. At equal score, prefer the change that deletes code. Set a budget (it has none). |
| DeepMind AlphaEvolve, OpenEvolve | A sandboxed evaluator; cheap checks gate the expensive ones | Keeps a population of candidates | Max iterations or a target score | Run fast checks first. Check the final result more strictly than each try. |
| Ralph loop (Geoffrey Huntley) | Tests, types and build budgets push back | Rejects changes that fail them | A human | Fresh context for every try. State lives in git and files, not in the chat. |
| Lighthouse CI | Median of 3 to 5 runs, plus a budgets file | Fails the build when over budget | n/a | Noisy scores need the median of several runs. |

### Good and bad scores

| Score | Noise | Use |
|---|---|---|
| Bundle size (gzip bytes) | none | Good. Full tests must pass, so features cannot be deleted to shrink it. |
| Type errors, lint warnings | none | Good. The script rejects new suppressions. |
| Unused exports or files (knip), duplicated lines (jscpd) | none | Good cleanup scores. |
| Test run time, build time, cold start | medium | Median of 3 to 5 runs, minimum gain about 5%. |
| Lighthouse performance | high | Median of 5, minimum gain of 3 points. Better as a "must not get worse" check. |
| Eval score of an AI feature | medium | Only with a held-out set the Improver never reads. |
| Complexity or line count alone | none | Bad. Rewards cramped or chopped-up code. |
| Test coverage alone | none | Bad. Rewards trivial tests. |
| Any score the bot can edit | n/a | Never. |

### Anti-slop: popular sources

Stars and licenses as the research worker read them on 2026-11-29; star counts are rough and not re-checked.

| Source | Kind | License | What we take |
|---|---|---|---|
| anthropics/skills, `frontend-design` (~200k stars) | AI skill | Apache-2.0 | Warnings on cliché heroes and default type |
| pbakaus/impeccable (~119k) | AI skill plus rules that need no AI | Apache-2.0 | UI tells, P0 to P3 audit levels |
| blader/humanizer (~75k) | AI skill | MIT | Writing tells, built on Wikipedia's guide |
| Nutlope/hallmark (~63k) | Design checks plus screenshots | MIT | Three levels: never ship, overrule on record, polish |
| emilkowalski/skills (~61k) | AI skill | MIT | Motion rules |
| ibelick/ui-skills (~12k) | AI skill | MIT | Code-level UI rules; "line, why, fix" output |
| cursor/plugins, `deslop` skill | AI skill | not confirmed | Code slop checklist for a diff |
| Wikipedia, "Signs of AI writing" | Guide | CC BY-SA | Writing tells |
| sam-paech/antislop-sampler, EQ-Bench slop score | Word lists | Apache-2.0 | Seed list of over-used words |
| GitClear AI code quality research (2025) | Research | n/a | Copy-pasted lines now outnumber refactored (moved) lines, and short-term churn about doubled |

Free plain tools: knip (ISC), jscpd (MIT), type-coverage (MIT), eslint-plugin-sonarjs (LGPL-3.0), ruff (MIT), vulture (MIT), Vale (MIT).

We write every rule in our own words with a link to its source and copy no text, as with D20. That avoids license duties and keeps the rules in the kit's style.

### What the bot looks for

**Code** (lane 1):
- Comments that repeat the code, talk to the reader like a chat, or are leftover stubs ("TODO: implement", "rest of code here").
- Defensive code for cases that cannot happen: a try/catch that only re-throws or swallows the error, null checks on values that cannot be null.
- Type and lint escapes: `any`, `as unknown as`, `@ts-ignore`, `eslint-disable`, `# noqa`, `# type: ignore`.
- New helpers that copy an existing one; dead code; unused exports, files and dependencies.
- Abstraction for one caller: a wrapper, factory, interface or config option used once.
- Style that does not match the rest of the file; unrelated lines reformatted.
- Fake tests: tests that assert nothing or only a mock, skipped tests, `expect(true)`.
- Made-up APIs or packages; debug prints and noisy logging left in.

**UI** (lane 2): the list in `ui-visual-design.md`, plus one default font (often Inter) everywhere, gray text on colored backgrounds, rounded icon tiles above every heading, cramped padding, skipped heading levels, the "big number, small label, stats row" hero, one colored word in every headline, fake stats and placeholder text, `transition: all`, `ease-in` on entrances, `h-screen` on mobile, icon-only buttons with no label, and motion that ignores `prefers-reduced-motion`.

**Writing** (lane 3: README, docs, UI copy, commit and pull request text, client updates):
- Stock words: delve, tapestry, testament, seamless, robust, leverage, elevate, unlock, empower, cutting-edge, game-changer, realm, pivotal, vibrant, embark, foster.
- "Not just X, it's Y" contrasts, lists of three by reflex, dramatic one-line closers.
- Puffed-up importance ("plays a pivotal role"), vague sources ("experts say"), stacked hedges.
- Chat leftovers: "Great question", "Certainly!", "I hope this helps", "Let me know if".
- Em-dash overuse, a bold label on every bullet, emoji bullets, a closing summary that repeats the text above it.

### Three levels (from hallmark, in plain words)

- **Block**: broken or fake. Skipped or empty tests, stub markers, made-up imports, a layout broken at 375 px, contrast or label failures. Fix it before merge.
- **Fix or explain**: a slop tell. Fix it, or keep it with `slop-ignore: <reason>` on the line. The owner's brand voice always wins.
- **Polish**: optional. Goes to the Manager brief, never to the pull request comment.

Any finding can be kept with `slop-ignore: <reason>`. Kept items are listed in the comment under "kept on record", so the owner sees them.

### Bot manners (adds to `rules/BOTS.md` §12)

- Changed lines only. Old slop goes to a debt list in the weekly brief.
- Plain tools first. Then the AI reads the changed hunks once, with the checklists, up to 800 changed lines. Above that, only tool findings are reported, with a note.
- **Untrusted pull requests** (from a fork or an author who is not the owner or the crew) get only checks that run nothing from the repo: the kit's own scanner. Linters such as eslint and knip load config files, and those files are code. Source: GitHub Security Lab, "Preventing pwn requests".
- Suggests fixes; never pushes by default.
- A missing tool is reported as "skipped: <tool> missing", never as a pass.

### Proposed roster change

| Bot | Change | Level | Trigger | Default |
|---|---|---|---|---|
| Improver | v2 loop, `improver.json`, `tools/improver.mjs` | Work | After a merge, or Run now | Off; opt-in with the owner's "yes" (D39) |
| Anti-slop (new; panda on mint) | New starter, skill and scanner | Report | Pull request opened or pushed (webhook or poll), plus a weekly debt scan | In setup's default set; paused at install like every bot (D38) |

### More bots (owner to add)

The owner wants to add more bots to v0.8.0 after the T3 Noir update. They get researched and added here before the build starts. Until then, this spec covers the two bots above.

### In scope (balanced, recommended)

Improver:
1. `improver.json` schema, validator and tests. Fields: score command, direction, runs, minimum gain, "must not get worse" checks, fast checks, full tests, protected paths, allowed paths, size limit per try, budgets, owner approval date.
2. `tools/improver.mjs` (Node, no dependencies) with tests. Commands: `baseline`, `try`, `status`. It reads `improver.json` from `main`, not from the working branch. It refuses to run outside an `improver/*` branch in its own worktree. It rejects protected-path changes, new suppressions and oversized diffs before it runs anything. Then it runs the fast checks, the score (median of N), the full tests and the "must not get worse" checks; decides keep or undo; commits or resets; and logs the try.
3. `rules/BOTS.md` §6 rewritten: the loop, the simplicity rule, the stop rules, the final re-measure and how to pick a score.
4. Improver starter v2. The loader prompt calls the script. Each try's edit goes to a fresh child thread when the harness allows it; otherwise the bot rebuilds its brief from the log each try. At the end it re-measures the branch against `main` once more and opens one pull request with the try table.

Anti-slop:

5. `skills/anti-slop/`: `SKILL.md` (order, levels, output, the ignore marker, trusted and untrusted pull requests) plus `code.md`, `ui.md` and `writing.md` checklists with sources. `ui-visual-design.md` keeps its list and links to `ui.md`.
6. `tools/slop-scan.mjs` (Node, no dependencies) with tests. It reads a git diff, checks only added lines, uses only kit rules, and prints findings as text or JSON with file, line, level and rule id. It exits non-zero only on Block findings. It covers the tells a pattern can catch (see B4). It is safe on untrusted pull requests because it runs nothing from the repo.
7. Anti-slop starter (`templates/bots/starters/anti-slop/`): webhook and poll triggers like the Reviewer, a weekly debt scan, Report level, one comment per pull request. On trusted branches it also runs knip, jscpd, type-coverage, ruff and vulture when they are installed.

Shared:

8. GLOBAL §1: files are written without AI-slop tells (link to `writing.md`). Definition of Done item 4 (`rules/BOTS.md` §11 and `templates/bots/dod.md`) becomes "lint, format, type and anti-slop checks show no new errors or Block findings".
9. The `feature` skill's build step and the Fixer starter run the anti-slop quick check on their own diff before they open a pull request.
10. `setup` question 9 adds Anti-slop to the default bot set. Also: the `bots` skill starters table (15 rows), README, CHANGELOG, validator test counts (15 starters), known template ids in the crew validator, and `tools/check.sh` lines.
11. An auditor review (Claude Fable 5.2, fresh context) of `tools/improver.mjs` before merge, because it runs commands from a config file and resets git.

### Out of scope

- Fork work: the app runs the score and enforces the write-deny list, Improver tries show on the board, and Anti-slop joins the **Set up from Agent-kit** list. This waits for fork R8.1 and R8.2 (see "Later" in B7).
- An Anti-slop fix mode that pushes commits.
- Screenshots at 375 px and 1280 px inside Anti-slop. The Tester owns screenshots; Anti-slop reads them when they exist.
- A Vale style pack, and running the writing check on the kit's own docs in CI.
- Population search in the style of AlphaEvolve. One branch at a time is enough for app code.
- Auto-merge of Improver pull requests.

### Sizes (pick one)

| Size | Scope | Agent time | Weakness |
|---|---|---|---|
| Minimal | Rules and templates only: BOTS §6 rewrite, Improver starter v2 prompt, the `anti-slop` skill with three checklists, the Anti-slop starter (the AI reads the diff with the checklists; plain tools when installed). No scripts, no schema. | about 3 h | The AI measures and decides keep or undo itself, so it can misread noise or game the score. No scanner for pattern-level tells. |
| **Balanced (recommended)** | In scope items 1 to 11 | about 8 to 10 h | Fresh context per try depends on the harness. UI screenshots rely on the Tester. |
| Hardened | Balanced, plus: a Vale style pack and a CI writing check on the kit's own docs; Anti-slop fix mode; a screenshot lane in Anti-slop; a held-out check runner (a second test set the Improver cannot read); a fresh child for every Improver try, with no fallback; detailed fork integration specs | about 16 to 20 h | More to maintain. The fork parts still wait for R8. |

Recommendation: **Balanced.** Its key safety step is that a script, not the AI, decides keep or undo. Minimal skips that step.

### Risks and tradeoffs

- **Deleting features for a score.** An untested feature could be cut to shrink a bundle. Guard: full tests and "must not get worse" checks pass on every keep; the Improver never removes exports, routes or commands; the Reviewer and the owner see every kept change; "simplify" keeps are labeled.
- **Noisy machines.** A busy laptop makes timing scores lie. Guard: a noise check at baseline. If the spread of the baseline runs is larger than the minimum gain, the run stops with "score too noisy".
- **Indirect tampering.** Changing a fixture, mock, build config or lockfile can move the score. Guard: the default protected list covers tests, fixtures, mocks, snapshots, CI files, tool configs, manifests, lockfiles and `improver.json`. The owner can add more.
- **Cost.** Each try is an AI edit plus test runs. Guard: budgets (tries, minutes, minutes per try), 5 misses in a row, 3 crashes in a row, or the target score reached.
- **False positives in Anti-slop.** Dead-code tools miss dynamic imports. Some defensive code guards real cases, and some comments explain why. Guard: Block only for hard facts; everything else is "fix or explain"; a comment that explains why is never removed; `slop-ignore` keeps a reason on record.
- **Noise and style fights.** Guard: changed lines only, one comment, Polish goes to the brief, the owner's voice wins, and a project can adjust the word list.
- **Untrusted code.** Linters run repo config files. Guard: those tools run on trusted branches only.
- **Prompt injection.** Pull request text can carry orders. Guard: as for every bot (BOTS §8), the prompt carries only the repo name and the link.
- **A dishonest bot.** The Improver has a shell, so it can run git itself; `improver.mjs` only stops an honest bot. Audit (2026-11-29) fixes: renames and non-ASCII paths are checked on both sides, protected patterns match at any depth, `--main` cannot point at the bot's branch, resets go only to a commit in the branch's history, and baseline needs a clean worktree. Still open: changes to git-ignored files (for example `node_modules`) are not seen, `runs: 1` makes the noise check a no-op, a timed-out command can leave child processes, and one try can overshoot `maxMinutes`. Guard: the Reviewer re-checks the full diff of every Improver pull request and the score is measured again from `main` in CI or by the owner before merge; the fork moves the score run into the app (Later).

### How "done" is judged (Given/When/Then)

Improver:
1. Given an approved `improver.json` and a change that improves the score by at least the minimum gain with every check passing, when `improver.mjs try` runs, then it commits the change with the score change in the message and logs `keep`.
2. Given a change that improves the score but fails the full tests or a "must not get worse" check, when `try` runs, then the worktree goes back to the last kept commit and the log says `discard` with the reason.
3. Given a change that touches a protected path or `improver.json`, when `try` runs, then it is rejected before any command runs.
4. Given a change that adds `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `# noqa` or `# type: ignore`, when `try` runs, then it is rejected.
5. Given a score command that prints nothing, `true` or `NaN`, or exits non-zero, when the score is read, then the try is logged as `crash` and is never scored as a number.
6. Given baseline runs whose spread is larger than the minimum gain, when `baseline` runs, then it stops with "score too noisy" and makes no try.
7. Given a change whose score change is smaller than the minimum gain, that removes at least 10 net lines and passes every check, when `try` runs, then it is kept and logged `keep-simplify`.
8. Given a gain smaller than twice the minimum gain that adds more than 20 net lines, when `try` runs, then it is discarded as "too much code for the gain".
9. Given a diff larger than the size limit, when `try` runs, then it is rejected as `too big`.
10. Given 5 misses in a row, 3 crashes in a row, a used-up budget or the target score reached, when `status` runs, then it reports `stop` with the reason.
11. Given the script is started in the main checkout or on a branch not named `improver/*`, when any command runs, then it refuses and changes nothing.
12. Given `improver.json` was changed on the working branch, when `try` runs, then the script still uses the version on `main`.
13. Given an `improver.json` with no approval date, when the validator runs, then it fails.

Anti-slop:

14. Given a diff that adds "delve" to a README and `expect(true).toBe(true)` to a test, when `slop-scan` runs, then both are reported with file, line, level and rule id, and the exit code is non-zero because the empty test is Block.
15. Given the same text on a line the diff did not change, when `slop-scan` runs, then it is not reported.
16. Given a flagged line with `slop-ignore: <reason>`, when `slop-scan` runs, then it is listed as "kept on record", not as a finding. With an empty reason it stays a finding.
17. Given a pull request from a fork, when the bot runs, then only `slop-scan` runs and the report names each skipped tool and why.
18. Given a pull request with no findings, when the bot runs, then it posts nothing and the run shows in the audit log.
19. Given a second push to the same pull request, when the bot runs, then it edits its one comment.
20. Given knip is not installed, when the bot runs on a JavaScript project, then the report says "skipped: knip missing".

Shared:

21. `bash tools/check.sh` passes with the new validators, scripts and tests. The installer tests pass on Windows, macOS and Linux with 15 starters. CI is green.

### Decisions for you (say "proceed" to take every recommendation)

| # | Question | Recommendation |
|---|---|---|
| Q1 | Size | Balanced |
| Q2 | Who decides keep or undo | A kit script (`tools/improver.mjs`), not the AI |
| Q3 | Where the score is set | `improver.json` in the project root, read from `main`, changed only through a pull request the owner merges |
| Q4 | Keep changes that delete code at an equal score ("simplify") | Yes, labeled in the pull request |
| Q5 | Fresh context per try | A fresh child thread when the harness allows it; otherwise rebuild the brief from the log each try |
| Q6 | One Anti-slop bot or three | One bot with three lanes: code, UI, writing |
| Q7 | Anti-slop level | Report: suggested fixes in one comment, no pushes |
| Q8 | Anti-slop in setup's default bot set | Yes, paused at install like every bot |
| Q9 | Writing checks: own scanner or Vale | Own zero-dependency scanner now; a Vale pack later (Hardened) |
| Q10 | Copy rules from the repos or rewrite them | Rewrite in our own words with links (like D20) |
| Q11 | Slop rule in GLOBAL §1 and Definition of Done item 4 | Yes |
| Q12 | The v0.7.0 tag | Tag v0.7.0 first (when you say so), then v0.8.0 on its own |
| Q13 | Name and picture | "Anti-slop", panda on a mint tile |

### Before anything works (your steps)

- **Improver:** pick one score per project and approve its `improver.json` (through `setup` or by hand). Turn the Improver on; it stays opt-in.
- **Anti-slop:** optional installs per project: knip, jscpd and type-coverage (JavaScript and TypeScript), or ruff and vulture (Python). The bot works without them and says what it skipped.
- The webhook trigger needs a public URL, as for the Reviewer. Polling needs none.

### Standards applied

- Hill climbing and score gaming: Karpathy, autoresearch (github.com/karpathy/autoresearch); OpenEvolve (github.com/algorithmicsuperintelligence/openevolve); Google DeepMind, AlphaEvolve (github.com/google-deepmind/alphaevolve); Geoffrey Huntley, "Ralph" (ghuntley.com/ralph); Lighthouse CI configuration, runs and median (github.com/GoogleChrome/lighthouse-ci/blob/main/docs/configuration.md); DeepMind, "Specification gaming: the flip side of AI ingenuity" (2020).
- Small changes and review: Google Engineering Practices, small CLs (google.github.io/eng-practices).
- Code slop: cursor/plugins `deslop` (github.com/cursor/plugins); GitClear AI code quality research (gitclear.com); knip (github.com/webpro-nl/knip); jscpd (github.com/kucherenko/jscpd); type-coverage (github.com/plantain-00/type-coverage); eslint-plugin-sonarjs; ruff (github.com/astral-sh/ruff); vulture (github.com/jendrikseipp/vulture).
- UI slop: github.com/pbakaus/impeccable; github.com/ibelick/ui-skills; github.com/emilkowalski/skills; github.com/anthropics/skills (`frontend-design`); github.com/Nutlope/hallmark; WCAG 2.2.
- Writing slop: en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing; github.com/blader/humanizer; github.com/sam-paech/antislop-sampler; eqbench.com; vale.sh.
- Security: GitHub Security Lab, "Keeping your GitHub Actions and workflows secure: Preventing pwn requests"; OWASP Top 10 for LLM Applications 2025.

## Part B: technical notes (agent detail)

### B1. `improver.json` (draft)

```json
{
  "score": { "command": "npm run -s size:gzip", "direction": "lower", "runs": 1, "minGainPercent": 1 },
  "mustNotWorsen": [
    { "name": "test time", "command": "node scripts/test-time.mjs", "direction": "lower", "runs": 3, "tolerancePercent": 5 }
  ],
  "fastChecks": ["npm run -s lint", "npm run -s typecheck"],
  "fullTests": "npm test",
  "allow": ["src/**"],
  "protect": [],
  "maxChangedLines": 80,
  "maxFiles": 3,
  "budget": { "maxTries": 20, "maxMinutes": 60, "minutesPerTry": 10, "missesToStop": 5, "crashesToStop": 3, "target": null },
  "approved": "2026-12-01"
}
```

- The score command prints one number on its last non-empty line. Anything else (empty, `true`, `NaN`, text) is a crash.
- `runs` defaults to 1 for counts and sizes and should be 3 to 5 for timing.
- Always protected, on top of `protect`: `improver.json`; tests (`**/*.test.*`, `**/*.spec.*`, `**/__tests__/**`, `test/**`, `tests/**`); fixtures, mocks and snapshots; `.github/**` and other CI files; tool config (`*.config.*`, `tsconfig*.json`, `.eslintrc*`, `pyproject.toml`, `setup.cfg`); manifests and lockfiles; `.env*`.
- The validator also checks that `allow` and `protect` do not overlap and that `approved` is an ISO date.

### B2. `tools/improver.mjs`

- `baseline`: checks the branch and worktree, reads the config from `main`, runs the score `runs` times and takes the median. Spread is (max − min) / median. If the spread is larger than `minGainPercent`, it stops with "score too noisy". Otherwise it logs a `baseline` row.
- `try --note "<one line>"`:
  1. Guards: branch `improver/*`, not the main worktree, config read from `main`.
  2. Changed and untracked files: reject a protected path or a path outside `allow`.
  3. `git diff --numstat`: reject over `maxChangedLines` or `maxFiles`.
  4. Added lines: reject new suppressions (the list is shared with `slop-scan`).
  5. Fast checks in order; the first failure means discard.
  6. Score median, compared with the last kept score.
  7. Keep candidates: a gain of at least `minGainPercent` (but not under 2× that while adding more than 20 net lines), or a simplify (score change under `minGainPercent` and at least 10 net lines removed). Then the full tests and the "must not get worse" checks. All pass: commit `perf(improver): <note> (<old> -> <new>, <change>%)`, or `refactor(improver): simplify, <note>`. Otherwise discard.
  8. Discard: `git reset --hard <last kept>` and `git clean -fd`. This is allowed only because guard 1 passed.
  9. Log one row: time, commit or `-`, score, change %, status (`keep`, `keep-simplify`, `discard`, `rejected`, `crash`), reason, note.
- `status`: reads the log and prints tries, keeps, misses in a row, crashes in a row and minutes used, then `continue` or `stop: <reason>`.
- Every command prints one JSON line. Exit code 0 means it ran, whatever the result; non-zero means a usage error or a refusal.
- The log lives in the bot folder, `memory/improver/<repo>.tsv`, outside the repo, so a reset never deletes it. `--log` changes the path.
- Commands run with `spawnSync` and a shell, with `minutesPerTry` as the timeout.

### B3. Improver run (loader prompt outline)

1. Skip the run if a crew build is in progress.
2. Create a worktree on `improver/<date>` from `main`.
3. Run `baseline`. Stop if the score is too noisy.
4. Until `status` says stop: pick one idea that is not already in the log, get the edit made (a fresh child with a short brief: the config, the last 10 log rows and the target files; or the bot itself), then run `try`.
5. At the end, with any keeps: re-measure the branch head against `main` (median of `runs`), push the branch, open one pull request with the log table and ask the Reviewer. Report in Needs you. With no keeps: a quiet note in the Manager brief.

### B4. `tools/slop-scan.mjs`

- Input: `--base <ref>` (default `main`), or `--diff <file>` with a unified diff (for untrusted pull requests, fetched with `gh pr diff`). Only added lines are checked.
- Rules live in the script as data: id, lane, level, file globs, pattern, message, source link. A project may add words or turn rules off in `.slop.json`, which is read from the base branch so a pull request cannot switch its own rules off.
- First rule set:
  - Block: skipped tests (`.skip(`, `xit(`, `xdescribe(`, `@pytest.mark.skip` with no reason), empty asserts (`expect(true).toBe(true)`, `assert True`), stub markers ("TODO: implement", "rest of code", "existing code here").
  - Fix or explain: suppressions (`eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `# noqa`, `# type: ignore`, `istanbul ignore`); `: any`, `as any`, `as unknown as`; debug prints in source files; emoji in code and commit text; stock words; chat leftovers; "not just ..., it's" contrasts; more than 2 em dashes in one paragraph; `transition: all`; `ease-in` entrances; `h-screen`.
  - Left to the AI pass: comments that repeat code, one-caller abstractions, style drift, lists of three, puffery.
- `slop-ignore: <reason>` on the same line or the line above keeps the line on record. An empty reason does not count.
- Output: text by default, `--json` on request. Exit 1 when a Block finding remains, otherwise 0.

### B5. Anti-slop run (loader prompt outline)

1. Trusted or not: a same-repo branch by the owner or the crew is trusted; anything else runs in kit-only mode.
2. Run `slop-scan` on the diff.
3. Trusted only: run the installed tools (knip, jscpd, type-coverage, ruff, vulture) and keep only findings on changed files and lines.
4. AI pass: one read of the changed hunks (up to 800 changed lines) with the three checklists. Drop findings the tools already gave. Each finding: file and line, level, a one-sentence reason and a suggested fix.
5. Merge into one comment (Block, Fix or explain, kept on record). Polish goes to the Manager brief. Edit the existing comment on later pushes.
6. Weekly: a whole-repo scan; the debt list goes to the Manager brief, never to a pull request.

### B6. File changes (balanced)

| Path | Change |
|---|---|
| `schemas/improver.schema.json`; `tools/validate-improver.mjs`; `tools/test-validate-improver.mjs` | new |
| `tools/improver.mjs`; `tools/test-improver.mjs` | new |
| `tools/slop-scan.mjs`; `tools/test-slop-scan.mjs` | new |
| `tools/check.sh` | three new lines |
| `rules/BOTS.md` | §6 rewrite, §11 item 4, §12 anti-slop manners |
| `templates/bots/dod.md` | item 4 |
| `rules/GLOBAL.md` | §1, one line |
| `skills/anti-slop/SKILL.md`, `code.md`, `ui.md`, `writing.md` | new |
| `skills/standards/ui-visual-design.md` | link to `ui.md` |
| `templates/bots/starters/improver/*` | v2 |
| `templates/bots/starters/anti-slop/*` | new |
| `templates/bots/starters/fixer/*` | self-check before a pull request |
| `tools/test-validate-bot-templates.mjs` | 15 starters |
| `tools/validate-crew.mjs`, `schemas/crew.schema.json` | `kit-anti-slop` as a known template id |
| `skills/feature/SKILL.md` | self-check step |
| `skills/bots/SKILL.md`, `skills/setup/SKILL.md` | starter row, default set, Improver score question |
| `README.md`, `CHANGELOG.md` | v0.8.0 entries |
| `docs/DECISIONS.md`, `docs/STATE.md` | D42 onward |

The installers render every starter folder and copy every skill, so no installer change is expected. If one is needed, `install.ps1` and `install.sh` change together, with their tests (project rule 3).

### B7. Phases

0. Approval of this spec; decisions recorded as D42 onward. Branch `feat/v0.8-improver-anti-slop`.
1. Spike (researcher, read-only, 30 minutes): does impeccable ship a command-line tool with JSON output for trusted branches; which knip and jscpd flags limit output to changed files; can a scheduled T3 task start a child thread in the same worktree.
2. Rules and skill text: BOTS §6, §11 and §12; `dod.md`; GLOBAL §1; `skills/anti-slop/*`.
3. Improver tooling: schema, validator, `improver.mjs`, tests, `check.sh` (implementation worker).
4. Anti-slop tooling: `slop-scan.mjs`, tests, `check.sh` (implementation worker, in parallel with phase 3; separate files).
5. Starters and wiring: Improver v2, Anti-slop, Fixer, validator counts, crew ids, the `feature`, `bots` and `setup` skills.
6. Docs: README, CHANGELOG, STATE, DECISIONS.
7. Proof: full `check.sh` and installer tests (bulk worker), auditor on `improver.mjs`, green CI on the pull request.
8. Release: merge with the owner's "yes"; tag v0.8.0 when the owner says so.

Later, in the fork, after R8.1 and R8.2: the app reads `improver.json`, runs the score itself and enforces the write-deny list; Improver tries show on the board; Anti-slop joins the **Set up from Agent-kit** list.
