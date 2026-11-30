# State
Updated: 2026-11-30 · Branch: main · Last commit: 69c4c60 docs(state): v0.9.0 merged as PR #17 and tagged

## Now
Kit v0.9.0 (kit upgrade, Hardened, both tiers) is merged to `main` as PR #17 (`065b998`), CI green on all 4 checks, tagged v0.9.0. Proof: `bash tools/check.sh` passes, installer tests pass (bash 68/0, PowerShell 47/0), slop scan 0/0/0. The audit (native Opus subagent, same vendor as the lead, because the Team 2 account had no Fable credits) found no high issues. Its must-fix items are done: four souls get back lost Never items, `check-frontmatter` rejects malformed YAML, and `check-templates`, the privacy sheet and the `check.sh` no-node note are fixed. Remaining audit notes are recorded as known limits in the spec.

## Done this session
- Idea source: agency-agents, concepts only (D47). Nothing copied.
- Status words, `templates/briefs/` brief cards, accessibility, payments and privacy sheets, updated security and production sheets, six sharper starters, skill additions (feature, bots, handoff, anti-slop, client).
- `tools/check-markdown.mjs`, `tools/check-frontmatter.mjs`, `tools/check-templates.mjs` with tests, wired into `tools/check.sh`.
- Decisions D47 to D50.

## Next
1. v0.7 phase 8, fork R8.9.4 (Codex image worker): Codex is signed in (`codex login status`: ChatGPT), but the design is open. The crew schema has no image role, and the spec does not say how a bot gets an image job. The owner picks the shape before it is built.
2. Run `setup` to write `local/crew.json` (pick the projects). Without it, "Set up from Agent-kit" in T3 Noir has nothing to read.

## Fork status (2026-11-30)
- T3 Noir accepts the kit's `crew.example.json` and all 15 starters, and the installed `~/.t3noir` templates match the kit. v0.9.0 souls and `rules/BOTS.md` status words reached the fork thread.
- Fork R8.9.3 (Set up from Agent-kit) and R8.9.5 (scheduler queue at 3, Work bots first, one catch-up run) are built and tested on `feat/bots-r8-crew`.

## Blockers
- none.

## Open decisions
- none

## Related threads
- T3 Noir Crew (R8) thread in the fork project.
