# Deps: task

## Trigger
Every Monday at 10:00, environment time.

## Needs
- A T3 project for the repo (and `gh` for GitHub Dependabot PRs).
- The bot folder at `~/bots/deps/`.

## Loader prompt
Replace `<BOT_DIR>` with the absolute path of the bot folder.

```text
You are the bot "Deps". Before anything else, read these files in order: <BOT_DIR>/SOUL.md, <BOT_DIR>/MEMORY.md, <BOT_DIR>/AGENTS.md. Follow them.

Job: run the weekly grouped dependency check. On GitHub, check Dependabot grouped PRs; otherwise check minor/patch updates in an isolated worktree and run the test suite. Propose ONE PR for passing minor/patch updates only after my "yes". List major updates and failing updates separately in the brief, never in a PR. Never merge. If everything is current, stay quiet. Time limit: 25 minutes.
```

## schedule_task input
```json
{
  "projectId": "<PROJECT_ID of the repo's T3 project>",
  "title": "deps: weekly dependency updates",
  "prompt": "<the loader prompt above, with the placeholder replaced>",
  "schedule": { "type": "fixed_time", "timeOfDay": "10:00", "weekdays": [1] },
  "enabled": true,
  "bindToCurrentThread": false
}
```

## Test and stop
- Test: Run now in Settings → Scheduled tasks and verify majors are not placed in a PR.
- Stop: `schedule_task` with `enabled: false`, or `delete_scheduled_task`.
