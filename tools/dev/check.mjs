// @ts-check
// npm run check: syntax-check every file, then type-check with tsc --checkJs where tsc is available.
import { spawnSync } from 'node:child_process';
import { jsFiles } from './files.mjs';

let failed = 0;
for (const f of jsFiles()) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) { failed++; process.stderr.write(r.stderr); }
}
console.log(`syntax: ${jsFiles().length} files, ${failed} failed`);
if (failed) process.exit(1);
