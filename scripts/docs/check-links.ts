/**
 * Checks that the documentation's references still point at real files:
 *   node scripts/docs/check-links.ts
 *
 * - Every relative Markdown link `[text](path)` in every checked file must resolve.
 * - Every backticked repo path (`src/…`, `docs/…`, `art/…`, …) in the current docs must exist.
 *   History (docs/build-log.md, docs/plans/completed/) is exempt from this one: it may name
 *   files that have since gone. So are drafts in art/review/, which git ignores: they are only on
 *   the computer that made them.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');
const SKIP_DIRS = new Set(['node_modules', '.git', '.venv-sprites', 'test-results', 'dist']);
const HISTORY = ['docs/build-log.md', 'docs/plans/completed/'];
const DRAFTS = 'art/review/';
const REPO_DIRS = ['src/', 'docs/', 'art/', 'scripts/', 'tests/', '.claude/', 'public/'];

function markdownFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP_DIRS.has(name)) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return markdownFiles(path);
    return name.endsWith('.md') ? [path] : [];
  });
}

/** A backticked path worth checking: a repo path with no placeholders, globs or options. */
function repoPath(text: string): string | null {
  const path = text.replace(/[:#].*$/, '').replace(/\/$/, '');
  if (!REPO_DIRS.some((dir) => path.startsWith(dir)) || path.startsWith(DRAFTS)) return null;
  return /[\s<>*{}|…]/.test(path) ? null : path;
}

const problems: string[] = [];
for (const file of markdownFiles(ROOT)) {
  const rel = relative(ROOT, file);
  const text = readFileSync(file, 'utf8');
  for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (!target || /^[a-z]+:/i.test(target) || target.startsWith('#')) continue;
    const path = decodeURI(target.replace(/#.*$/, ''));
    if (!existsSync(resolve(dirname(file), path))) problems.push(`${rel}: link ${target}`);
  }
  if (HISTORY.some((h) => rel.startsWith(h)) || rel.startsWith('art/')) continue;
  for (const [, code] of text.matchAll(/`([^`\n]+)`/g)) {
    const path = code && repoPath(code);
    if (path && !existsSync(join(ROOT, path))) problems.push(`${rel}: path ${path}`);
  }
}

if (problems.length > 0) {
  console.error(`Broken documentation references:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log('Documentation references OK');
