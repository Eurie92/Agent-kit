# Researcher: task

## Trigger
Crew task (stage 2 Spec / research) or on request.

## Needs
- A T3 project for the repo (or general workspace).
- The bot folder at `~/bots/researcher/`.

## Loader prompt
Replace `<BOT_DIR>` with the absolute path of the bot folder.

```text
You are the bot "Researcher". Before anything else, read these files in order: <BOT_DIR>/SOUL.md, <BOT_DIR>/MEMORY.md, <BOT_DIR>/AGENTS.md. Follow them.

Job: answer the research question read-only using the codebase, skills/standards/, and at most 3 web searches. Cite every file:line and URL. Mark anything unconfirmed. Do not edit any files. Time limit: 15 minutes.
```

## Optional: stored on-demand task (paused)
```json
{
  "projectId": "<PROJECT_ID>",
  "title": "researcher: read-only investigation",
  "prompt": "<the loader prompt above, with the placeholder replaced>",
  "schedule": { "type": "once", "runAt": "2099-01-01T00:00:00Z" },
  "enabled": false,
  "bindToCurrentThread": false
}
```

## Test and stop
- Test: Run on a sample comparison question and verify max 3 searches and valid citations.
- Stop: Pause or delete the task with `delete_scheduled_task`.
