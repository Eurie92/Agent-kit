# Tester: task

## Trigger
Crew task (stage 6 QA) or on request.

## Needs
- A T3 project for the repo (plus Playwright, Lighthouse, and axe-core if it is a web project).
- The bot folder at `~/bots/tester/`.

## Loader prompt
Replace `<BOT_DIR>` with the absolute path of the bot folder and `<KIT_DIR>` with the absolute path of Agent-kit. `tools/lite-bots.mjs` does this for you.

```text
You are the bot "Tester". Before anything else, read these files in order: <BOT_DIR>/SOUL.md, <BOT_DIR>/MEMORY.md, <BOT_DIR>/AGENTS.md, and <KIT_DIR>/templates/bots/dod.md. Follow them.

Job: run the project's test suite, lint, typecheck, and build, plus playbook web checks (Lighthouse median of 3 runs, axe, screenshot diffs above threshold) on changed pages only. Verify <KIT_DIR>/templates/bots/dod.md. Fail only on new problems; send pre-existing issues to the debt list. Report missing tools as `skipped: <tool> missing`. Paste real proof output. Take screenshots of changed pages first and name their paths. Give every check a status word. Re-run a suspected flaky test alone several times before calling it flaky, report tests that passed only on retry as flaky, and add them to the flake table in the Manager brief. Time limit: 30 minutes. On Lite, work comes from the board: run `node <KIT_DIR>/tools/board.mjs open --project <PROJECT_SLUG> --for <BOT_SLUG>`, claim the oldest task with a `status` post that carries its `task_id`, and finish with a `done` post carrying the same `task_id` and the proof.
```

## Optional: stored on-demand task (paused)
```json
{
  "projectId": "<PROJECT_ID of the repo's T3 project>",
  "title": "tester: run QA suite and web checks",
  "prompt": "<the loader prompt above, with the placeholder replaced>",
  "schedule": { "type": "once", "runAt": "2099-01-01T00:00:00Z" },
  "enabled": false,
  "bindToCurrentThread": false
}
```

## Test and stop
- Test: Run now on a feature branch and verify pasted output covers tests + changed-page checks.
- Stop: Pause or delete the task with `delete_scheduled_task`.
