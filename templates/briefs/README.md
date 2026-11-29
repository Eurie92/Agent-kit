# Worker brief cards

Workers on some providers (Antigravity) load no rule files, so a brief must carry every rule the worker needs. These cards are that brief. Copy one, fill the `<...>` slots, delete what does not apply, and paste it as the task of `delegate_task` (stock T3 Code) or as a crew member's task (T3 Noir, from the Manager).

| Card | Use for |
|---|---|
| [research.md](research.md) | Read-only lookups: docs, standards, stack comparisons, a map of an unfamiliar codebase |
| [implementation.md](implementation.md) | Code and tests for one well-defined part of an approved plan |
| [bulk.md](bulk.md) | Full test, lint, type or build runs; mass mechanical edits; reading many files |
| [review.md](review.md) | Second look at a diff against its spec, before merge |
| [audit.md](audit.md) | Outside adversarial review of high-stakes work (see the `audit` skill) |

## Rules for the lead
- One job per card. Split independent topics into parallel cards.
- Fill in the time budget. If a worker runs past it, read its progress and decide: wait, cut scope or take over.
- Redact secrets before pasting (GLOBAL §6).
- Every card asks for status words (`PASS`, `FAIL`, `HOLD`, `NOT TESTED`, `NOT DETERMINED`) and a fixed return shape, so results can be compared and checked.
- Review every result before using it. A worker's `PASS` is a claim until its output is pasted.
