#!/usr/bin/env node
// Validates YAML frontmatter in skills/*/SKILL.md. Node 18+, no external dependencies.
//   node tools/check-frontmatter.mjs             checks skills/*/SKILL.md
//   node tools/check-frontmatter.mjs <dir|file>  checks the given skills dir or SKILL.md files
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SKILLS_DIR = join(KIT, 'skills');
// Lowercase words joined by single hyphens: no leading, trailing or double hyphen.
const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const BLOCK_SCALAR_RE = /^([>|])([+-]?\d*|\d*[+-]?)(?:\s+#.*)?$/;
// YAML needs a space (or end of line) after the colon: "name:foo" is one plain string, not a key.
const KEY_LINE_RE = /^([A-Za-z0-9_-]+):(?:[ \t]+(.*))?$/;

// Returns an error message for a scalar this simple parser cannot read safely, else ''.
function scalarProblem(value) {
  if (/^["']/.test(value)) {
    const q = value[0];
    if (value.length < 2 || !value.endsWith(q)) return 'unbalanced quote';
    const inner = value.slice(1, -1);
    if (q === '"' && /(^|[^\\])"/.test(inner)) return 'unescaped double quote inside a double-quoted value';
    if (q === "'" && /'(?!')/.test(inner.replace(/''/g, ''))) return 'unescaped single quote inside a single-quoted value';
    return '';
  }
  if (/^[\[{]/.test(value)) return 'flow sequence or mapping, expected a plain string';
  if (/^[&*!%@`]/.test(value)) return 'value starts with a reserved YAML character';
  if (/:\s/.test(value)) return 'unquoted ": " inside a value (quote the value)';
  if (/\s#/.test(value)) return 'unquoted " #" inside a value starts a comment (quote the value)';
  return '';
}

function stripQuotes(value) {
  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function parseBlockScalar(fmLines, startIndex, style) {
  const collected = [];
  let i = startIndex;
  while (i + 1 < fmLines.length) {
    const next = fmLines[i + 1];
    if (next.trim() === '' || /^[ \t]+/.test(next)) {
      collected.push(next);
      i++;
    } else {
      break;
    }
  }
  // Drop trailing blank lines before computing block content.
  while (collected.length && collected[collected.length - 1].trim() === '') {
    collected.pop();
  }
  if (!collected.length) return { value: '', nextIndex: i };

  let minIndent = Infinity;
  for (const line of collected) {
    if (line.trim() === '') continue;
    const indentMatch = line.match(/^([ \t]+)/);
    if (indentMatch) minIndent = Math.min(minIndent, indentMatch[1].length);
  }
  const stripped = collected.map((line) =>
    line.trim() === '' ? '' : minIndent < Infinity ? line.slice(minIndent) : line,
  );

  if (style === '|') {
    return { value: stripped.join('\n').trim(), nextIndex: i };
  }
  // Folded scalar ('>'): join adjacent non-empty lines with a space, preserve blank-line breaks.
  const paragraphs = [];
  let current = [];
  for (const line of stripped) {
    if (line.trim() === '') {
      if (current.length) {
        paragraphs.push(current.join(' '));
        current = [];
      }
    } else {
      current.push(line.trim());
    }
  }
  if (current.length) paragraphs.push(current.join(' '));
  return { value: paragraphs.join('\n').trim(), nextIndex: i };
}

/**
 * Validate a SKILL.md file's frontmatter content against the Agent Skills spec.
 * Returns an array of error strings.
 */
export function checkFrontmatter(content, fileLabel, expectedFolder = basename(dirname(resolve(fileLabel)))) {
  const errors = [];
  const lines = content.split(/\r?\n/);

  if (lines[0] !== '---') {
    errors.push(`${fileLabel}: first line must be exactly "---"`);
    return errors;
  }

  const closeIdx = lines.indexOf('---', 1);
  if (closeIdx === -1) {
    errors.push(`${fileLabel}: missing closing "---" frontmatter line`);
    return errors;
  }

  const fmLines = lines.slice(1, closeIdx);
  const seen = new Set();
  const fields = {};

  for (let i = 0; i < fmLines.length; i++) {
    const line = fmLines[i];
    if (line.trim() === '' || /^\s*#/.test(line)) continue;
    if (/^[ \t]/.test(line) || /^-\s/.test(line)) continue;

    const m = line.match(KEY_LINE_RE);
    if (!m) {
      errors.push(`${fileLabel}: invalid frontmatter line "${line}"`);
      continue;
    }

    const key = m[1];
    const rest = (m[2] ?? '').trim();
    if (seen.has(key)) {
      errors.push(`${fileLabel}: duplicate frontmatter key "${key}"`);
    }
    seen.add(key);

    let value;
    const blockMatch = rest.match(BLOCK_SCALAR_RE);
    if (blockMatch) {
      const parsed = parseBlockScalar(fmLines, i, blockMatch[1]);
      value = parsed.value;
      i = parsed.nextIndex;
    } else {
      const problem = rest === '' ? '' : scalarProblem(rest);
      if (problem) errors.push(`${fileLabel}: key "${key}" has malformed value (${problem})`);
      value = stripQuotes(rest).trim();
    }

    if (!Object.hasOwn(fields, key)) {
      fields[key] = value;
    }
  }

  if (!Object.hasOwn(fields, 'name') || fields.name === '') {
    errors.push(`${fileLabel}: frontmatter must include non-empty "name"`);
  } else {
    if (!NAME_RE.test(fields.name) || fields.name.length > 64) {
      errors.push(`${fileLabel}: name "${fields.name}" must be 1-64 chars of lowercase letters, digits, and hyphens`);
    }
    if (expectedFolder && fields.name !== expectedFolder) {
      errors.push(`${fileLabel}: name "${fields.name}" must equal folder name "${expectedFolder}"`);
    }
  }

  if (!Object.hasOwn(fields, 'description') || fields.description === '') {
    errors.push(`${fileLabel}: frontmatter must include non-empty "description"`);
  } else {
    if (fields.description.length < 20) {
      errors.push(`${fileLabel}: description must be at least 20 characters (got ${fields.description.length})`);
    }
    if (fields.description.length > 1024) {
      errors.push(`${fileLabel}: description must be at most 1024 characters (got ${fields.description.length})`);
    }
  }

  return errors;
}

/** Validate every `<skillsDir>/<name>/SKILL.md`. Returns `{ files, failures }`. */
export function checkSkillsDir(skillsDir = DEFAULT_SKILLS_DIR) {
  if (!existsSync(skillsDir)) {
    return { files: 0, failures: [{ file: skillsDir, errors: [`${skillsDir}: skills directory not found`] }] };
  }
  const entries = readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));
  const failures = [];
  let files = 0;

  for (const entry of entries) {
    const skillFile = join(skillsDir, entry.name, 'SKILL.md');
    if (!existsSync(skillFile)) {
      failures.push({ file: skillFile, errors: [`${entry.name}/SKILL.md: missing SKILL.md`] });
      continue;
    }
    files++;
    const errors = checkFrontmatter(readFileSync(skillFile, 'utf8'), skillFile, entry.name);
    if (errors.length) failures.push({ file: skillFile, errors });
  }

  if (files === 0 && failures.length === 0) {
    failures.push({ file: skillsDir, errors: [`${skillsDir}: no skill folders found`] });
  }
  return { files, failures };
}

function main(argv) {
  if (argv.length === 0) {
    const { files, failures } = checkSkillsDir(DEFAULT_SKILLS_DIR);
    if (failures.length) {
      for (const f of failures) {
        for (const e of f.errors) console.log(`FAIL ${e}`);
      }
      return 1;
    }
    console.log(`ok   frontmatter (${files} skill(s))`);
    return 0;
  }

  const failures = [];
  let files = 0;
  for (const arg of argv) {
    const abs = resolve(arg);
    if (existsSync(abs) && statSync(abs).isDirectory()) {
      const res = checkSkillsDir(abs);
      files += res.files;
      failures.push(...res.failures);
    } else {
      files++;
      let errors;
      try {
        errors = checkFrontmatter(readFileSync(abs, 'utf8'), arg, basename(dirname(abs)));
      } catch (e) {
        errors = [`${arg}: could not read file (${e.message})`];
      }
      if (errors.length) failures.push({ file: arg, errors });
    }
  }

  if (failures.length) {
    for (const f of failures) {
      for (const e of f.errors) console.log(`FAIL ${e}`);
    }
    return 1;
  }
  console.log(`ok   frontmatter (${files} skill(s))`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
