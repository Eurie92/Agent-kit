# Definition of Done

A change is done when every item below holds. Mark an item that does not apply "n/a" with a reason; never skip one silently. Mark each other item with a status word (`PASS`, `FAIL`, `HOLD`, `NOT TESTED`, `NOT DETERMINED`); an item left `NOT TESTED` or `HOLD` means not done. A project may add items in its `AGENTS.md`.

1. Every Given/When/Then passes, with the test output pasted.
2. The change is a small PR on a feature branch, with Conventional Commit messages.
3. Tests cover the new behavior and edge cases; the full suite passed once before the PR (small changes that touch no shared code: the related tests are enough).
4. Lint, format, type and anti-slop checks show no new errors or Block findings (`skills/anti-slop`); a clean build works.
5. No secrets in code, logs, commits, prompts or images; the secret scan is clean.
6. No new high or critical dependency issues.
7. UI changes pass keyboard use, contrast and labels (WCAG 2.2 AA basics; axe clean on changed pages).
8. Errors and empty states are handled; nothing fails silently.
9. README or docs match the new behavior; CHANGELOG `Unreleased` is updated.
10. Checked on a preview or in a real run, with a screenshot or output.
11. The diff was reviewed: by the lead for normal work, by the auditor (`audit` skill) for high-stakes work.
12. Outward steps (merge to main, release, publish) have the owner's "yes".
