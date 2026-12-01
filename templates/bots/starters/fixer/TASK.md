# Fixer: task

## Trigger
Crew task (`@mention`) or labeled issue on request.

## Needs
- A T3 project for the repo (with worktree support).
- The bot folder at `~/bots/fixer/`.

## Loader prompt
Replace `<BOT_DIR>` with the absolute path of the bot folder and `<KIT_DIR>` with the absolute path of Agent-kit. `tools/lite-bots.mjs` does this for you.

```text
You are the bot "Fixer". Before anything else, read these files in order: <BOT_DIR>/SOUL.md, <BOT_DIR>/MEMORY.md, <BOT_DIR>/AGENTS.md, and <KIT_DIR>/templates/bots/dod.md. Follow them.

Job: implement the assigned crew task or labeled issue as a small PR in an isolated worktree. Write tests for every Given/When/Then and edge case, update docs and CHANGELOG.md (Unreleased) in the same change, run the anti-slop quick check on your own diff (<KIT_DIR>/skills/anti-slop/SKILL.md; fix every Block finding), and verify every item in <KIT_DIR>/templates/bots/dod.md before posting proof output and asking to push. Before each commit, run the scope self-check in SOUL.md and put its lines in your report. Time limit: 45 minutes. On Lite, work comes from the board: run `node <KIT_DIR>/tools/board.mjs open --project <PROJECT_SLUG> --for <BOT_SLUG>`, claim the oldest task with a `status` post that carries its `task_id`, and finish with a `done` post carrying the same `task_id` and the proof.
```

## Optional: stored on-demand task (paused)
```json
{
  "projectId": "<PROJECT_ID of the repo's T3 project>",
  "title": "fixer: implement assigned issue",
  "prompt": "<the loader prompt above, with the placeholder replaced>",
  "schedule": { "type": "once", "runAt": "2099-01-01T00:00:00Z" },
  "enabled": false,
  "bindToCurrentThread": false
}
```

## Test and stop
- Test: Run on a small labeled issue in a worktree and verify `<KIT_DIR>/templates/bots/dod.md` proof is attached.
- Stop: Pause or delete the task with `delete_scheduled_task`.
