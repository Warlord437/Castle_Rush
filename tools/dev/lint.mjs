// @ts-check
// npm run lint: project rules that a generic linter would not know (AGENTS.md "Rules you must never break").
import { readFileSync } from 'node:fs';
import { jsFiles } from './files.mjs';

// Rule 1: the engine is pure. These engine files are CLIs or experiment drivers and may time themselves.
const ENGINE_TOOLING = new Set(['run.js', 'run_v1.js', 'sweep.js', 'search.js', 'experiments.js', 'lord_experiments.js', 'report.js', 'report_v1.js']);
const IMPURE = /\b(Date\.now|new Date\(|Math\.random|performance\.now|process\.|require\(|from 'node:(fs|net|http|https|child_process|os)')/;
// Rule 8: no secrets in source.
const SECRET = /(sk-[A-Za-z0-9_-]{20,}|sk-ant-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;

const problems = [];
for (const f of jsFiles()) {
  const src = readFileSync(f, 'utf8');
  const base = f.split('/').pop() ?? f;
  if (f.startsWith('packages/engine/') && !f.includes('/test/') && !ENGINE_TOOLING.has(base)) {
    src.split('\n').forEach((line, i) => { if (IMPURE.test(line) && !line.trim().startsWith('//')) problems.push(`${f}:${i + 1} engine must stay pure: ${line.trim()}`); });
  }
  if (SECRET.test(src)) problems.push(`${f}: looks like a secret`);
}
for (const p of problems) console.error(p);
console.log(`lint: ${jsFiles().length} files, ${problems.length} problems`);
if (problems.length) process.exit(1);
