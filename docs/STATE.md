# State
Updated: 2026-11-30 · Branch: main · Last commit: 065b998 feat(kit): v0.9.0 kit upgrade (#17)

## Now
Kit v0.9.0 (kit upgrade, Hardened, both tiers) is merged to `main` as PR #17 (`065b998`), CI green on all 4 checks, tagged v0.9.0. Proof: `bash tools/check.sh` passes, installer tests pass (bash 68/0, PowerShell 47/0), slop scan 0/0/0. The audit (native Opus subagent, same vendor as the lead, because the Team 2 account had no Fable credits) found no high issues. Its must-fix items are done: four souls get back lost Never items, `check-frontmatter` rejects malformed YAML, and `check-templates`, the privacy sheet and the `check.sh` no-node note are fixed. Remaining audit notes are recorded as known limits in the spec.

## Done this session
- Idea source: agency-agents, concepts only (D47). Nothing copied.
- Status words, `templates/briefs/` brief cards, accessibility, payments and privacy sheets, updated security and production sheets, six sharper starters, skill additions (feature, bots, handoff, anti-slop, client).
- `tools/check-markdown.mjs`, `tools/check-frontmatter.mjs`, `tools/check-templates.mjs` with tests, wired into `tools/check.sh`.
- Decisions D47 to D50.

## Next
1. Tell the T3 Noir Crew (R8) thread, through the owner, that starter `template.json` souls and `rules/BOTS.md` §5 and §11 (status words) changed in v0.9.0.
2. v0.7 phase 1 Codex spike: confirm the sign-in, record the model id, fill `optionsFor('codex')` in `tools/next-account.mjs`.
3. v0.7 phase 8 fork work (R8.9.3, R8.9.4, R8.9.5) after fork R8.1 and R8.2 land.

## Blockers
- none.

## Open decisions
- none

## Related threads
- T3 Noir Crew (R8) thread in the fork project.
