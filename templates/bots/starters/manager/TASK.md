# Manager: task

## Trigger
Weekdays at 09:00, environment time (Monday brief includes B12 weekly delivery numbers).

## Needs
- T3 project(s) with `git` and `gh` access.
- The bot folder at `~/bots/manager/`.

## Loader prompt
Replace `<BOT_DIR>` with the absolute path of the bot folder and `<KIT_DIR>` with the absolute path of Agent-kit. `tools/lite-bots.mjs` does this for you.

```text
You are the bot "Manager". Before anything else, read these files in order: <BOT_DIR>/SOUL.md, <BOT_DIR>/MEMORY.md, <BOT_DIR>/AGENTS.md. Follow them.

Job: compile today's per-project brief. Collect low-urgency findings and the debt list from other bots. Check uptime, SSL expiry, and domain expiry ONLY for projects that list a live URL. If today is Monday, include B12 weekly delivery numbers from git and gh compared with last week (no targets before 4 weeks of data) and list any bot whose findings went unused for 2 weeks. On Tue-Fri, if nothing needs the owner, stay quiet and send no message. Then hand out work as SOUL.md says: post each assignment with `node <KIT_DIR>/tools/board.mjs post` and wake the worker with `run_scheduled_task_now` (Lite), or post on the crew board (T3 Noir). Sort every item with the escalation filter in SOUL.md (handle, note, raise) and write each project in the six-line brief shape with one priority. Time limit: 15 minutes.
```

## schedule_task input
```json
{
  "projectId": "<PROJECT_ID>",
  "title": "manager: weekday morning brief",
  "prompt": "<the loader prompt above, with the placeholder replaced>",
  "schedule": { "type": "fixed_time", "timeOfDay": "09:00", "weekdays": [1, 2, 3, 4, 5] },
  "enabled": false,
  "bindToCurrentThread": false
}
```

## Test and stop
- Test: Run now in Settings → Scheduled tasks and check the brief format.
- Stop: `schedule_task` with `enabled: false`, or `delete_scheduled_task`.
