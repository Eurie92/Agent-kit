# Worker brief cards

Workers on some providers (Antigravity) load no rule files, so a brief must carry every rule the worker needs. These cards are that brief. Copy one, fill the `<...>` slots, delete what does not apply,, and paste it as the task of `delegate_task` (T3 Code) or of a native subagent. A fork needs no card: it already has the thread's context; give it the part and the return shape.

| Card | Use for |
|---|---|
| [research.md](research.md) | Read-only lookups: docs, standards, stack comparisons, a map of an unfamiliar codebase |
| [implementation.md](implementation.md) | Code and tests for one well-defined part of an approved plan |
| [bulk.md](bulk.md) | Mass mechanical edits, wide reads, summaries (long test runs go to a background shell in the lead's thread) |
| [review.md](review.md) | Second look at a diff against its spec, before merge |
| [audit.md](audit.md) | Outside adversarial review of high-stakes work (see the `audit` skill) |

## Rules for the lead
- Start a worker only through the gate in GLOBAL §4. If writing the card takes as long as the job, do the job.
- One job per card. Split independent topics into parallel cards.
- Fill in the time budget. If a worker runs past it, read its progress and decide: wait, cut scope or take over.
- Redact secrets before pasting (GLOBAL §6).
- Every card asks for status words (`PASS`, `FAIL`, `HOLD`, `NOT TESTED`, `NOT DETERMINED`) and a fixed return shape, so results can be compared and checked.
- Review every result before using it. A worker's `PASS` is a claim until its output is pasted.
- Never accept a weak result to save usage. A part that fails review once comes back to the lead.
- Workers run as harness child threads, not headless CLIs. Headless is for scripts and scheduled jobs.
- After a routing change, running threads keep their old habits; message each one the change.

## Account limits (pools)
With pools in `local/routing.json`, every delegation to a worker role goes like this:

1. Once per thread, call `orchestrator_capabilities` (T3 Code). Build `--available` from providers with `canRunChildTask: true`, as `driverKind:providerInstanceId` pairs joined by commas.
2. Run `node tools/next-account.mjs <role> --available <pairs>` from the kit. It prints the account, model and options.
3. `target: "delegate_task"`: call `delegate_task` with that `providerInstanceId`, `model` and `options`. `target: "native"`: a native subagent with that model. `target: "none"`: every account is spent; do the work yourself and tell the user.
4. Usage-limit error (quota, rate limit, 429, `RESOURCE_EXHAUSTED`, "limit reached"): run `node tools/next-account.mjs --spent <id> <role> --reason "<short error>"` (add `--until <ISO time>` when the error gives a reset time). Re-send the same card to the next pick and tell the worker to check `git status` for partial edits. One-line notice per switch.
5. `--status` lists every account; `--clear <id>` frees one by hand.

Host notes (T3 Code): Antigravity workers load no rule files, so the card carries every rule. Claude children take `options: { effort }`; Antigravity takes `options: { thought_level }`; Codex takes `options: { reasoningEffort }`.
