# State
Updated: 2026-11-29 · Branch: feat/v0.8-improver-anti-slop · Last commit: 052b329 docs(plan): approve v0.8.0 spec and add the task plan

## Now
Kit v0.8.0 (Improver v2 and Anti-slop) is built on `feat/v0.8-improver-anti-slop`, `docs/PLAN.md` tasks 1 to 10 done: `bash tools/check.sh` passes, installer tests pass (bash 68/0, PowerShell 47/0), and the audit of `tools/improver.mjs` is fixed or recorded as a known limit in the spec. Next: pull request, CI, then merge and tag on the owner's yes (task 11).

## Done this session
- v0.8.0 build: `tools/improver.mjs`, `tools/slop-scan.mjs`, `tools/validate-improver.mjs` and their tests (wired into `tools/check.sh`); `skills/anti-slop/`; Improver v2 and new Anti-slop starters; Fixer and `feature` self-check; `bots` and `setup` skills; BOTS §6/§11/§12, GLOBAL §1; README and CHANGELOG.
- Kit v0.7.0 "bots like a real team" merged to `main` as PR #15 (`fd62b38`), CI green on all checks. Built from `docs/SPEC-v0.7-bots-images.md` except phase 1 and phase 8 (below).
- v0.8.0 research (three read-only Gemini 4 Hydrogen jobs): hill-climbing loops, code slop, UI and writing slop. Findings are in the v0.8 spec.

## Next
1. v0.8.0: task 11 (pull request, CI green, merge and tag v0.8.0 on the owner's yes).
2. v0.7 phase 1 Codex spike: Codex now shows in T3 (option `reasoningEffort`); confirm the sign-in works, record the model id, then fill `optionsFor('codex')` in `tools/next-account.mjs`.
3. v0.7 phase 8 fork work (R8.9.3 Set up from Agent-kit, R8.9.4 Codex image worker, R8.9.5 scheduler checks) after fork R8.1 and R8.2 land.
4. Tag v0.7.0 when the owner says so.

## Blockers
- none.

## Open decisions
- none

## Related threads
- T3 Noir Crew (R8) thread in the fork project.
