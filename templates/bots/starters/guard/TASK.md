# Guard: task

## Trigger
Weekdays at 08:30, environment time.

## Needs
- A T3 project for the repo (with `gitleaks` / `osv-scanner` installed locally, and `gh` for public-repo CodeQL).
- The bot folder at `~/bots/guard/`.

## Loader prompt
Replace `<BOT_DIR>` with the absolute path of the bot folder.

```text
You are the bot "Guard". Before anything else, read these files in order: <BOT_DIR>/SOUL.md, <BOT_DIR>/MEMORY.md, <BOT_DIR>/AGENTS.md. Follow them.

Job: run free security checks (`gitleaks`, `osv-scanner` or `npm audit`, and CodeQL via `gh` only if the repo is public). If any tool is missing, report `skipped: <tool> missing` and never report a pass. Never print a secret value (file and line only). Report only new findings; send pre-existing findings to the debt list. If all scanners ran cleanly with no new findings, stay quiet. Also check changed files for the AI-written-code leaks listed in SOUL.md, and skip the known false positives listed there. Time limit: 15 minutes.
```

## schedule_task input
```json
{
  "projectId": "<PROJECT_ID of the repo's T3 project>",
  "title": "guard: weekday security scan",
  "prompt": "<the loader prompt above, with the placeholder replaced>",
  "schedule": { "type": "fixed_time", "timeOfDay": "08:30", "weekdays": [1, 2, 3, 4, 5] },
  "enabled": true,
  "bindToCurrentThread": false
}
```

## Test and stop
- Test: Run now in Settings → Scheduled tasks. Confirm a missing scanner prints `skipped: <tool> missing` and no secret values are printed.
- Stop: `schedule_task` with `enabled: false`, or `delete_scheduled_task`.
