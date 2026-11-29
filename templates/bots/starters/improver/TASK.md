# Improver: task

## Trigger
Opt-in only (off by default). Run after a merge to `main`, or with Run now. Never mid-build.

## Needs
- A T3 project for the repo.
- An `improver.json` in the repo root on `main`, with an `approved` date (example: `rules/improver.example.json` in Agent-kit; check it with `node tools/validate-improver.mjs improver.json`). Changes to it go through a pull request the owner merges.
- The bot folder at `~/bots/improver/`.

## Pick a score
- One number that one command prints on its last line: bundle size, build time, test time, a Lighthouse score.
- Stable: run it 3 times; if the runs differ by more than `minGainPercent`, raise `runs` or pick another score.
- Hard to game: pair a speed score with `mustNotWorsen` checks, and keep tests, fixtures and configs protected (the script always protects them).

## Loader prompt
Replace `<BOT_DIR>` with the absolute path of the bot folder, `<KIT_DIR>` with the absolute path of the Agent-kit folder, and `<REPO>` with the repo name.

```text
You are the bot "Improver". Before anything else, read these files in order: <BOT_DIR>/SOUL.md, <BOT_DIR>/MEMORY.md, <BOT_DIR>/AGENTS.md. Follow them.

Job: one hill-climbing run on this repo. Stop now if a build is mid-task or improver.json on main has no approved date.
1. Create a worktree on a new branch improver/<today's date> from main.
2. In it, run: node <KIT_DIR>/tools/improver.mjs baseline --log <BOT_DIR>/memory/improver/<REPO>.tsv. If it says stop, report the reason and end.
3. Loop: read the log; make ONE small change inside "allow" (a fresh child thread for the edit when you can start one; otherwise rebuild your brief from the log); run node <KIT_DIR>/tools/improver.mjs try --note "<what you changed>" --log <same log>; then run status with the same log. Stop when status says stop.
4. Never commit, reset or edit improver.json, tests, fixtures, CI, configs, manifests or lockfiles yourself; the script does all keeping and undoing.
5. If anything was kept: re-measure the branch and main once more, then propose one pull request with the try table via Needs you. If nothing was kept: a short summary to the Manager brief.
Time limit: the budget in improver.json.
```

## Optional: stored post-merge task (must start paused / opt-in)
```json
{
  "projectId": "<PROJECT_ID of the repo's T3 project>",
  "title": "improver: hill-climbing run",
  "prompt": "<the loader prompt above, with the placeholders replaced>",
  "schedule": { "type": "once", "runAt": "2099-01-01T00:00:00Z" },
  "enabled": false,
  "bindToCurrentThread": false
}
```

## Test and stop
- Test: with an approved `improver.json`, use Run now once. Check the log: a `baseline` row, then one row per try (`keep`, `keep-simplify`, `discard`, `rejected` or `crash`), and a stop reason from `status`.
- Stop: keep `enabled: false`, or delete with `delete_scheduled_task`. The worktree and the `improver/*` branch can be deleted once the pull request is closed.
