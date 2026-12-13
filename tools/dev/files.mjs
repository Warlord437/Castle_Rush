// @ts-check
// Lists the project's own JavaScript files for check and lint (skips node_modules, reference/, generated output).
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOTS = ['packages', 'apps', 'tools', 'test'];
const SKIP = new Set(['node_modules', 'vendor', 'results', 'results_v1', 'results_lord', 'dist', 'test-results']);

/** @param {string} root @returns {string[]} */
export function jsFiles(root = process.cwd()) {
  /** @type {string[]} */
  const out = [];
  /** @param {string} dir */
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (SKIP.has(name) || name.startsWith('.')) continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(m?js)$/.test(name)) out.push(relative(root, p));
    }
  };
  for (const r of ROOTS) { try { walk(join(root, r)); } catch { /* folder not created yet */ } }
  return out.sort();
}
