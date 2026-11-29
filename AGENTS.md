# Agent-kit

A portable set of rules, skills, templates and an installer that makes coding agents (Claude Code, Codex, Antigravity, T3 Code) work the same way across projects.

Global rules: `rules/GLOBAL.md`, `local/MODELS.md` and `local/PREFS.md`. This file wins where they conflict.

## Stack
- Markdown (rules, skills, docs), JSON Schema 2020-12, Node.js scripts (`tools/*.mjs`, no dependencies), PowerShell 5.1 and bash installers.

## Commands
| Job | Command |
|---|---|
| All checks | `bash tools/check.sh` |
| Routing tests | `node tools/test-validate-routing.mjs`, `node tools/test-next-account.mjs` |
| Bot template tests | `node tools/test-validate-bot-templates.mjs` |
| Repo check tests | `node tools/test-check-markdown.mjs`, `node tools/test-check-frontmatter.mjs`, `node tools/test-check-templates.mjs` |
| Installer tests | `powershell -File install/test-install.ps1`, `bash install/test-install.sh` |

## Layout
- `rules/` global rules and examples; `local/` personal settings (git-ignored)
- `skills/` one folder per skill with `SKILL.md`
- `templates/` project and bot templates
- `schemas/` JSON Schemas; `tools/` validators and helpers; `install/` installers
- `docs/` STATE, SPEC, PLAN, DECISIONS, LESSONS

## Project rules
1. Nothing under `local/` is ever committed; it holds personal settings.
2. `.ps1` files stay ASCII (PowerShell 5.1 reads BOM-less files as ANSI).
3. `install.ps1` and `install.sh` change together, with their tests.
4. Every new validator or schema gets a test script and a line in `tools/check.sh`.
5. Public repo: no private paths, project names, emails or account names in tracked files (D26).
6. User-visible changes update README and CHANGELOG in the same change.

## Never
- Commit `local/`, `.env*` or credentials.
