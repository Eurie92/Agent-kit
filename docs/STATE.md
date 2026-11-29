# State
Updated: 2026-11-29 · Branch: feat/bots-images · Last commit: 56b0251 feat(rules): reply in English by default for every agent (#14)

## Now
Kit v0.7.0 "bots like a real team" built from `docs/SPEC-v0.7-bots-images.md` (balanced, approved 2026-11-29). In review as one pull request.

## Done this session
- Spec approved with every recommendation (Q1 to Q12); decisions D36 to D41 recorded.
- Phase 0: kit `AGENTS.md` and this file.
- Phase 2: `rules/BOTS.md`, GLOBAL §4 image bullet and §13 bots and crew, standards entries, Definition of Done pointers in `feature` and `ship`.
- Phase 3: optional `image` routing role with `noFallback`, with tests.
- Phase 4: `local/crew.json` schema, example, validator and tests.
- Phase 5: installer renders kit templates into `~/.t3` and `~/.t3noir` (`tools/render-bot-template.mjs`), with tests on both installers.
- Phase 6: 14 starters; mascots and tiles limited to the fork's catalog and checked by the validator.
- Phase 7: `visual-assets.md`, `bots` skill v3, `setup` image and bots questions, README, CHANGELOG.

## Next
1. Phase 1 Codex spike after the user signs in again (`codex logout`, `codex login`): record the Codex model id and option id, then fill `optionsFor('codex')` in `tools/next-account.mjs`.
2. Phase 8 fork work (R8.9.3 Set up from Agent-kit, R8.9.4 Codex image worker, R8.9.5 scheduler checks) after fork R8.1 and R8.2 land.
3. Release v0.7.0 (tag) when the owner says so.

## Blockers
- Codex sign-in is stale (401); the image spike waits for the user.

## Open decisions
- none

## Related threads
- T3 Noir Crew (R8) thread in the fork project.
