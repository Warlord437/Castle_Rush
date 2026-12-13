// @ts-check
// npm run check: syntax-check every file, then type-check files marked // @ts-check with tsc (checkJs off elsewhere).
import { spawnSync, execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { jsFiles } from './files.mjs';

const files = jsFiles();
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) { failed++; process.stderr.write(r.stderr); }
}
console.log(`syntax: ${files.length} files, ${failed} failed`);
if (failed) process.exit(1);

// Type check. Prefer the project's own typescript; fall back to a global tsc.
const local = join('node_modules', '.bin', 'tsc');
const tsc = existsSync(local) ? local : spawnSync('tsc', ['--version']).status === 0 ? 'tsc' : null;
if (!tsc) {
  console.error('types: typescript is not installed (devDependency); type check skipped');
  process.exit(process.env.CI ? 1 : 0);
}
/** Where @types/node lives: the project's node_modules, the global npm root, or a preinstalled tool folder. */
let globalRoot = '';
try { globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim(); } catch { /* no npm */ }
const typeRoot = [join('node_modules', '@types'), join(globalRoot, '@types'), '/opt/node-tools/node_modules/@types']
  .find((d) => d && existsSync(join(d, 'node')));
const args = ['-p', 'tsconfig.json', ...(typeRoot ? ['--typeRoots', typeRoot] : [])];
const r = spawnSync(tsc, args, { encoding: 'utf8' });
process.stdout.write(r.stdout); process.stderr.write(r.stderr);
console.log(`types: tsc ${r.status === 0 ? 'clean' : 'failed'}`);
process.exit(r.status ?? 1);
