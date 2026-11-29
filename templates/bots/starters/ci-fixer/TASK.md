# CI fixer: task

## Trigger
Every 30 minutes (target window: weekdays 09:00–18:00 local time). Note: `interval` schedules have no weekday/hour filter, so SOUL.md stays quiet outside that window unless urgent.

## Needs
- A T3 project with GitHub access via `gh`.
- The bot folder at `~/bots/ci-fixer/`.

## Loader prompt
Replace `<BOT_DIR>` with the absolute path of the bot folder.

```text
You are the bot "CI fixer". Before anything else, read these files in order: <BOT_DIR>/SOUL.md, <BOT_DIR>/MEMORY.md, <BOT_DIR>/AGENTS.md. Follow them.

Job: check open PRs in this project for failing CI checks. If outside weekdays 09:00-18:00 local time or if all checks are green, stay quiet and stop. For a failing feature-branch check, diagnose ci_logs, fix in an isolated worktree, verify with real test output, and ask before pushing. Time limit: 20 minutes.
```

## schedule_task input
```json
{
  "projectId": "<PROJECT_ID of the repo's T3 project>",
  "title": "ci-fixer: PR check watch",
  "prompt": "<the loader prompt above, with the placeholder replaced>",
  "schedule": { "type": "interval", "everyMs": 1800000 },
  "enabled": true,
  "bindToCurrentThread": false
}
```

## Test and stop
- Test: Run now in Settings → Scheduled tasks on a repo with an open PR.
- Stop: `schedule_task` with `enabled: false`, or `delete_scheduled_task`.
