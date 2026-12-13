// Build the static web client into apps/web/dist: the page, its script, the engine modules it imports, the
// generated rules text and the icon sprite inlined. No bundler and no dependency: imports are rewritten to ./engine/.
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const src = resolve(root, 'apps/web/src'), out = resolve(root, 'apps/web/dist');
rmSync(out, { recursive: true, force: true });
mkdirSync(resolve(out, 'engine'), { recursive: true });

const ENGINE = ['engine_v1.js', 'bots_v1.js', 'config_v1.js', 'rng.js', 'view.js', 'options.js', 'names.js'];
for (const f of ENGINE) copyFileSync(resolve(root, 'packages/engine', f), resolve(out, 'engine', f));
copyFileSync(resolve(root, 'packages/protocol/src/rules.generated.js'), resolve(out, 'engine/rules.generated.js'));

const game = readFileSync(resolve(src, 'game.js'), 'utf8')
  .replaceAll('../../../packages/engine/', './engine/').replaceAll('../../../packages/protocol/src/', './engine/');
if (/\.\.\//.test(game)) throw new Error('game.js still imports outside the dist folder');
writeFileSync(resolve(out, 'game.js'), game);
copyFileSync(resolve(src, 'app.js'), resolve(out, 'app.js'));
copyFileSync(resolve(src, 'style.css'), resolve(out, 'style.css'));
const sprite = readFileSync(resolve(root, 'assets/icons/sprite.svg'), 'utf8').replace(/<\?xml[^>]*>\s*/, '');
writeFileSync(resolve(out, 'index.html'), readFileSync(resolve(src, 'index.html'), 'utf8').replace('<!--SPRITE-->', sprite));
console.log(`built ${out}: ${ENGINE.length + 5} files`);
