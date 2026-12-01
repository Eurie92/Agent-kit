#!/usr/bin/env bash
# Repo checks for contributors and CI. Run from anywhere: bash tools/check.sh
# Checks: skill front matter (bash + strict node check), nothing tracked under local/,
# ASCII-only PowerShell files, shell syntax, Markdown code fences and relative links,
# starter/brief templates, routing/bot-template/crew/improver JSON, and tool tests (needs node).
cd "$(dirname "$0")/.." || exit 1
FAILS=0
fail() { echo "FAIL $*"; FAILS=$((FAILS + 1)); }

# 1. Every skill folder has SKILL.md with front matter: name (= folder name) and description.
for d in skills/*/; do
  name=$(basename "$d")
  f="${d%/}/SKILL.md"
  if [ ! -f "$f" ]; then fail "$d has no SKILL.md"; continue; fi
  head -1 "$f" | grep -qx -- '---' || { fail "$f must start with a --- front matter line"; continue; }
  fm=$(awk 'NR==1{next} /^---$/{exit} {print}' "$f")
  printf '%s\n' "$fm" | grep -qx "name: $name" || fail "$f front matter needs 'name: $name'"
  printf '%s\n' "$fm" | grep -q '^description: .\{20,\}' || fail "$f front matter needs a 'description:' (20+ characters)"
done

# 2. Personal settings never get committed.
if git ls-files --error-unmatch local >/dev/null 2>&1 || [ -n "$(git ls-files local)" ]; then
  fail "files under local/ are tracked; they hold personal settings and must stay git-ignored"
fi

# 3. Windows PowerShell 5.1 reads files without a BOM as ANSI, so keep .ps1 files ASCII.
for f in $(git ls-files '*.ps1'); do
  if LC_ALL=C grep -n '[^[:print:][:space:]]' "$f" >/dev/null; then
    fail "$f has non-ASCII characters: $(LC_ALL=C grep -n '[^[:print:][:space:]]' "$f" | head -3 | cut -c1-80)"
  fi
done

# 4. Shell scripts parse.
for f in $(git ls-files '*.sh'); do
  bash -n "$f" 2>/dev/null || fail "$f has a bash syntax error (run: bash -n $f)"
done

# 5. Markdown fences & relative links, skill front matter, starter/brief templates,
#    routing/crew/improver schemas, and tool tests (needs node).
if command -v node >/dev/null 2>&1; then
  node tools/check-markdown.mjs || fail "markdown fence or link check failed"
  node tools/test-check-markdown.mjs >/dev/null || fail "tools/test-check-markdown.mjs failed (run it to see why)"
  node tools/check-frontmatter.mjs || fail "skill frontmatter check failed"
  node tools/test-check-frontmatter.mjs >/dev/null || fail "tools/test-check-frontmatter.mjs failed (run it to see why)"
  node tools/check-templates.mjs || fail "template check failed"
  node tools/test-check-templates.mjs >/dev/null || fail "tools/test-check-templates.mjs failed (run it to see why)"
  node tools/validate-routing.mjs || fail "routing file(s) do not match schemas/routing.schema.json"
  node tools/test-validate-routing.mjs >/dev/null || fail "tools/test-validate-routing.mjs failed (run it to see why)"
  node tools/test-next-account.mjs >/dev/null || fail "tools/test-next-account.mjs failed (run it to see why)"
  node tools/validate-bot-templates.mjs || fail "bot template(s) under templates/bots/starters failed validation"
  node tools/test-validate-bot-templates.mjs >/dev/null || fail "tools/test-validate-bot-templates.mjs failed (run it to see why)"
  node tools/validate-crew.mjs || fail "crew file(s) do not match schemas/crew.schema.json"
  node tools/test-validate-crew.mjs >/dev/null || fail "tools/test-validate-crew.mjs failed (run it to see why)"
  node tools/test-render-bot-template.mjs >/dev/null || fail "tools/test-render-bot-template.mjs failed (run it to see why)"
  node tools/validate-improver.mjs rules/improver.example.json || fail "rules/improver.example.json does not match schemas/improver.schema.json"
  node tools/test-validate-improver.mjs >/dev/null || fail "tools/test-validate-improver.mjs failed (run it to see why)"
  node tools/test-improver.mjs >/dev/null || fail "tools/test-improver.mjs failed (run it to see why)"
  node tools/test-slop-scan.mjs >/dev/null || fail "tools/test-slop-scan.mjs failed (run it to see why)"
  node tools/test-board.mjs >/dev/null || fail "tools/test-board.mjs failed (run it to see why)"
  node tools/test-crew-preset.mjs >/dev/null || fail "tools/test-crew-preset.mjs failed (run it to see why)"
  node tools/test-lite-bots.mjs >/dev/null || fail "tools/test-lite-bots.mjs failed (run it to see why)"
else
  echo "note: node not found, skipping markdown fence and link, strict frontmatter, template, routing, bot template, crew, improver and slop-scan checks and all tool tests (install Node 18+ to run them)"
fi

if [ "$FAILS" -eq 0 ]; then echo "check.sh: all checks passed"; exit 0; fi
echo "check.sh: $FAILS problem(s)"
exit 1
