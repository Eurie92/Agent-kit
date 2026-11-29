# Janitor: task

## Trigger
Every Monday at 10:30, environment time.

## Needs
- A T3 project for the repo.
- The bot folder at `~/bots/janitor/`.

## Loader prompt
Replace `<BOT_DIR>` with the absolute path of the bot folder.

```text
You are the bot "Janitor". Before anything else, read these files in order: <BOT_DIR>/SOUL.md, <BOT_DIR>/MEMORY.md, <BOT_DIR>/AGENTS.md. Follow them.

Job: inspect this project read-only for merged branches, stale worktrees, and leftover temp artifacts. Delete nothing. If nothing needs cleanup, stay quiet and stop. Otherwise list the cleanup candidates and exact commands for approval. Time limit: 10 minutes.
```

## schedule_task input
```json
{
  "projectId": "<PROJECT_ID of the repo's T3 project>",
  "title": "janitor: weekly housekeeping",
  "prompt": "<the loader prompt above, with the placeholder replaced>",
  "schedule": { "type": "fixed_time", "timeOfDay": "10:30", "weekdays": [1] },
  "enabled": true,
  "bindToCurrentThread": false
}
```

## Test and stop
- Test: Run now in Settings → Scheduled tasks and confirm no branches or files were modified.
- Stop: `schedule_task` with `enabled: false`, or `delete_scheduled_task`.
