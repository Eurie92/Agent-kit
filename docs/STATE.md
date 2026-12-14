# State
Updated: 2026-12-14 · Branch: feat/v0.11-lead-first

## Now
v0.11 lead-first (Balanced, plan in `docs/AUDIT-v0.11-dynamic-delegation.md`). The lead builds; workers start only through the gate in GLOBAL §4 (D55, D56). Bots and the crew are parked at tag `v0.10.0` (D57). The Definition of Done moved to `rules/DONE.md`.

## Done this session
- GLOBAL §4 rewritten as the gate; §13 Bots removed; GLOBAL down to about 5.8 KB.
- Pool and account-switch steps moved to `templates/briefs/README.md`, read only when a worker starts.
- Bots skill, `rules/BOTS.md`, bot templates, crew and improver schemas and tools removed; installers no longer install bot templates.
- Skills `feature`, `ship`, `client`, `handoff`, `setup` and `anti-slop` trimmed and pointed at the gate, background shells and `rules/DONE.md`.
- Old specs and the v0.10 plan moved to `docs/archive/`.

## Next
1. Use v0.11 on a real project for a week; note when the lead should have split work and did not, or the other way round.
2. Tune the D59 thresholds (10 minutes per part, 20+ files for a flood) from that use.
3. Trim GLOBAL further if the always-loaded total stays over 8 KB.
4. v0.7 phase 8, Codex image worker: design still open; the owner picks the shape.

## Blockers
- none.

## Open decisions
- none

## Related threads
- none
