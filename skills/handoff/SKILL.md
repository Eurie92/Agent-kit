---
name: handoff
description: Save or restore project state between threads. Use when the user says "save", "boot", "handoff", "wrap up", or starts a new thread in an existing project.
---

# Handoff (save / boot)

Threads carry no memory between each other. Files do. `docs/STATE.md` is the bridge.

## save
1. Rewrite `docs/STATE.md` from scratch using the template below. Max 60 lines. Facts only.
2. If decisions were made this session, append them to `docs/DECISIONS.md` with who made them. Then fix entries the work has made stale (an Open point now decided, a "later" item now done). STATE and DECISIONS must not contradict each other.
3. If `docs/PLAN.md` exists, tick finished tasks.
4. Commit the docs if the rest of the work is verified (GLOBAL §8): stage only the doc files you changed, by name (never `git add -A` or `.`). Otherwise leave them uncommitted and say so.
5. Reply: one line "Saved." plus the "Next" items.

## boot
1. If "Global rules (Agent-kit)" is not in your context, read `~/Desktop/Agent-kit/rules/GLOBAL.md`, `~/Desktop/Agent-kit/local/MODELS.md` and `~/Desktop/Agent-kit/local/PREFS.md` first and follow them. (Antigravity inside T3 Code loads no rule files on its own.) If the `local/` files are missing, say the kit is not set up and offer the `setup` skill.
2. Read, in order: `AGENTS.md`, `docs/STATE.md`, the Open rows of `docs/DECISIONS.md` (`grep Open docs/DECISIONS.md`), open tasks in `docs/PLAN.md`. Nothing else yet. Before changing an area, grep DECISIONS for it so a Locked row is never broken.
3. Run `git status` and `git log --oneline -5` to check STATE matches reality. Flag any mismatch, including DECISIONS entries that contradict STATE. A docs-only save commit on top of the "Last commit" in STATE is expected, not a mismatch.
4. Reply in 5 lines max: where we are, what is next, any blocker, then ask what to do.
5. Do not read old threads unless the user gives a link and the files miss something.
6. Optional, when the project is new to this thread and the task touches code: build a read-only codebase map in three levels and keep it in your context, not in a file. Level 1: top-level folders, one line each. Level 2: the modules or packages the task touches, with their entry points. Level 3: only the files the task will change, with the functions that matter. Read file headers and exports, not whole files. If the map needs a wide read (about 20+ files), use a read-only explore agent (GLOBAL §4).

If `docs/STATE.md` is missing: say so, build it from `git log`, the code and the docs, then show it to the user.

## lesson
When GLOBAL §10 says to log a lesson, append to `docs/LESSONS.md`:

```markdown
## <YYYY-MM-DD> <short title>
User's words: "<exact words; add an English translation if in another language; if not recorded, say so, never reconstruct>"
What was wrong: <one or two lines>
Why it got through: <the gap in rules or steps>
Fix (instruction | required step | check): <what changed and where>
```

A lesson that applies to every project is proposed for the kit's `rules/GLOBAL.md`.

## STATE.md template

```markdown
# State
Updated: <YYYY-MM-DD> · Branch: <branch> · Last commit: <short sha> <subject>

## Now
<1-3 lines: what the project is doing right now>

## Done this session
- ...

## Next
1. ...

## Blockers
- none

## Open decisions
- ...

## Related threads
- <link or title>: <why it matters>
```

"Last commit" is the last work commit before the save. The save commit that adds this file comes after it and is not listed.
