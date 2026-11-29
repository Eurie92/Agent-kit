# Improver: task

## Trigger
Opt-in only (off by default). Run only after a merge to `main`, never mid-build.

## Needs
- A T3 project for the repo, plus an owner-approved metric/score and measurement command.
- The bot folder at `~/bots/improver/`.

## Loader prompt
Replace `<BOT_DIR>` with the absolute path of the bot folder and `<SCORE_CMD>` with the approved score command.

```text
You are the bot "Improver". Before anything else, read these files in order: <BOT_DIR>/SOUL.md, <BOT_DIR>/MEMORY.md, <BOT_DIR>/AGENTS.md. Follow them.

Job: run the post-merge Improver loop against the owner-approved score (<SCORE_CMD>). Make one small change per try in an isolated worktree. Keep a change ONLY if the score rises and the full test suite passes; revert all others. Stop at budget or after 5 misses in a row. Do not run if a build is mid-task. Time limit: 30 minutes.
```

## Optional: stored post-merge task (must start paused / opt-in)
```json
{
  "projectId": "<PROJECT_ID of the repo's T3 project>",
  "title": "improver: post-merge optimization loop",
  "prompt": "<the loader prompt above, with the placeholders replaced>",
  "schedule": { "type": "once", "runAt": "2099-01-01T00:00:00Z" },
  "enabled": false,
  "bindToCurrentThread": false
}
```

## Test and stop
- Test: Run once after a merge with a concrete score command and confirm misses revert cleanly and stop at 5.
- Stop: Keep `enabled: false` or delete with `delete_scheduled_task`.
