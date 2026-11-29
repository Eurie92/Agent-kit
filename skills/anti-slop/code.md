# Code slop checklist

Check added and changed lines only. Rule ids in brackets are the ones `tools/slop-scan.mjs` reports; the rest need a tool or the AI read.

## Block
- **Fake tests**: a test that asserts nothing, only checks a mock it just set up, or asserts a constant (`expect(true).toBe(true)`, `assert True`) [empty-assert]. Source: cursor/plugins `deslop`.
- **Skipped tests** added in the change: `.skip(`, `xit(`, `xdescribe(`, `@pytest.mark.skip` with no reason [skipped-test].
- **Stub markers**: "TODO: implement", "rest of code here", "existing code here" [stub-marker]. The code is not done.
- **Made-up APIs or packages**: an import, method or option that does not exist in the installed version. Check the lockfile and the package's docs.

## Fix or explain
- **Type and lint escapes**: `any`, `as any`, `as unknown as`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `# noqa`, `# type: ignore`, `istanbul ignore`, `pragma: no cover` [suppression, ts-any]. Fix the type or say why on the line.
- **Comments that repeat the code** ("increment i by 1"), talk to the reader like a chat ("Here we...", "Now let's..."), or narrate the edit ("changed this to fix the bug"). A comment that explains *why* stays.
- **Defensive code for cases that cannot happen**: a try/catch that only re-throws or swallows, null checks on values the types already guarantee, fallback defaults that hide a bug.
- **Copies**: a new helper that does what an existing one does (jscpd, or search for the function's job). Reuse the old one.
- **Dead code**: unused exports, files, dependencies and parameters (knip, vulture).
- **Abstraction for one caller**: a wrapper, factory, interface, base class or config option with a single use. Inline it.
- **Style drift**: naming, error handling or formatting that does not match the rest of the file; unrelated lines reformatted.
- **Debug leftovers**: `console.log(`, `debugger;`, `print(` in app code, noisy logging [debug-print, debug-print-py].
- **Emoji in code or log messages** [no-emoji].

## Polish
- Long functions that would read better split; names that could be clearer; a test that could cover one more edge case.

## Sources
cursor/plugins `deslop` (github.com/cursor/plugins); GitClear, "AI Copilot Code Quality" (gitclear.com, copy-paste and churn growth); knip (github.com/webpro-nl/knip); jscpd (github.com/kucherenko/jscpd); type-coverage (github.com/plantain-00/type-coverage); eslint-plugin-sonarjs; ruff (github.com/astral-sh/ruff); vulture (github.com/jendrikseipp/vulture).
