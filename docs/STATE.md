# State
Updated: 2026-12-01 · Branch: main · Last commit: 98d2897 feat(bots): company preset, Lite auto-setup, Manager dispatch and board (#18)

## Now
Bot company (v0.10, Balanced, `docs/SPEC-v0.10-bot-company.md`) is merged to `main` as PR #18 (squash `98d2897`). It includes the README refresh. Not tagged yet. Proof: `bash tools/check.sh` all passed (new tests: board 9/9, crew-preset 15/15, lite-bots 17/17), slop scan 0/0/0. Advisor fallback is GPT-6.2 Astra (local routing only).

## Done this session
- Presets Starter, Company (13, recommended), Custom via `tools/crew-preset.mjs`.
- `tools/lite-bots.mjs` builds bot folders and paused tasks for stock T3 Code.
- `tools/board.mjs` Lite board; Manager at Work level hands out work and wakes workers with `run_scheduled_task_now` (spike, D54).
- Lite "Needs you" wording, `<KIT_DIR>` paths, setup Q9, bots skill, README, CHANGELOG, D51 to D54.

## Next
1. First real Lite run on a test project: `setup` with Company, create the paused tasks, turn on Manager, assign one test task, watch the worker post `done`. Not done yet.
2. Tag v0.10.0 after that run passes.
3. v0.7 phase 8, fork R8.9.4 (Codex image worker): design still open; the owner picks the shape.
4. Run `setup` to write `local/crew.json` for real projects.

## Fork status (2026-11-30)
- T3 Noir accepts the kit's `crew.example.json` and all 15 starters, and the installed `~/.t3noir` templates match the kit. v0.9.0 souls and `rules/BOTS.md` status words reached the fork thread.
- Fork R8.9.3 (Set up from Agent-kit) and R8.9.5 (scheduler queue at 3, Work bots first, one catch-up run) are built and tested on `feat/bots-r8-crew`.

## Blockers
- none.

## Open decisions
- none

## Related threads
- T3 Noir Crew (R8) thread in the fork project.
