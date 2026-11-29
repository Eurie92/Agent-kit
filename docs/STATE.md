# State
Updated: 2026-11-29 · Branch: main · Last commit: 076400a feat(bots): Improver v2 and the Anti-slop bot (v0.8.0) (#16)

## Now
Kit v0.8.0 (Improver v2 and Anti-slop) is merged to `main` as PR #16 (`076400a`), CI green on all checks: `bash tools/check.sh` passes, installer tests pass (bash 68/0, PowerShell 47/0), and the audit of `tools/improver.mjs` is fixed or recorded as a known limit in the spec. Only the v0.8.0 tag is left (task 11), on the owner's yes.

## Done this session
- v0.8.0 build: `tools/improver.mjs`, `tools/slop-scan.mjs`, `tools/validate-improver.mjs` and their tests (wired into `tools/check.sh`); `skills/anti-slop/`; Improver v2 and new Anti-slop starters; Fixer and `feature` self-check; `bots` and `setup` skills; BOTS §6/§11/§12, GLOBAL §1; README and CHANGELOG.
- Kit v0.7.0 "bots like a real team" merged to `main` as PR #15 (`fd62b38`), CI green on all checks. Built from `docs/SPEC-v0.7-bots-images.md` except phase 1 and phase 8 (below).
- v0.8.0 research (three read-only Gemini 4 Hydrogen jobs): hill-climbing loops, code slop, UI and writing slop. Findings are in the v0.8 spec.

## Next
1. Tag v0.7.0 and v0.8.0 when the owner says so.
2. v0.7 phase 1 Codex spike: Codex now shows in T3 (option `reasoningEffort`); confirm the sign-in works, record the model id, then fill `optionsFor('codex')` in `tools/next-account.mjs`.
3. v0.7 phase 8 fork work (R8.9.3 Set up from Agent-kit, R8.9.4 Codex image worker, R8.9.5 scheduler checks) after fork R8.1 and R8.2 land.

## Blockers
- none.

## Open decisions
- none

## Related threads
- T3 Noir Crew (R8) thread in the fork project.
