# State
Updated: 2026-11-29 · Branch: docs/v0.8-plan · Last commit: fd62b38 feat(bots): bots like a real team, image route and crew setup (v0.7.0) (#15)

## Now
Kit v0.8.0 plan drafted in `docs/SPEC-v0.8-improver-anti-slop.md`: Improver v2 (hill climbing with a script that decides keep or undo) and a new Anti-slop bot (code, UI and writing). Waits for the owner's approval. Nothing is built. The owner will add more bots to v0.8.0 after the T3 Noir update.

## Done this session
- Kit v0.7.0 "bots like a real team" merged to `main` as PR #15 (`fd62b38`), CI green on all checks. Built from `docs/SPEC-v0.7-bots-images.md` except phase 1 and phase 8 (below).
- v0.8.0 research (three read-only Gemini 4 Hydrogen jobs): hill-climbing loops, code slop, UI and writing slop. Findings are in the v0.8 spec.

## Next
1. Owner approves the v0.8 spec (Q1 to Q13) and adds any more bots; then record D42 onward and build on `feat/v0.8-improver-anti-slop`.
2. v0.7 phase 1 Codex spike: Codex now shows in T3 (option `reasoningEffort`); confirm the sign-in works, record the model id, then fill `optionsFor('codex')` in `tools/next-account.mjs`.
3. v0.7 phase 8 fork work (R8.9.3 Set up from Agent-kit, R8.9.4 Codex image worker, R8.9.5 scheduler checks) after fork R8.1 and R8.2 land.
4. Tag v0.7.0 when the owner says so.

## Blockers
- none for planning. The v0.8 build waits for approval.

## Open decisions
- v0.8 spec Q1 to Q13 (recommendations in the spec; "proceed" takes them all).

## Related threads
- T3 Noir Crew (R8) thread in the fork project.
