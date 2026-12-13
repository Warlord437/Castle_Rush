// Build the web client into ONE self-contained page, apps/web/dist/index.html: styles, icon sprite, engine, bots,
// rules text and the client script all inline. No bundler dependency: each ES module is wrapped in a function scope
// and its imports become lookups in a module table, in dependency order. One file loads anywhere a page can load.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const src = resolve(root, 'apps/web/src'), out = resolve(root, 'apps/web/dist');

// [module key, file]; keys are what the rewritten imports name (the import path's file name).
const MODULES = [
  ['rng.js', 'packages/engine/rng.js'], ['config_v1.js', 'packages/engine/config_v1.js'], ['names.js', 'packages/engine/names.js'],
  ['engine_v1.js', 'packages/engine/engine_v1.js'], ['bots_v1.js', 'packages/engine/bots_v1.js'], ['options.js', 'packages/engine/options.js'],
  ['view.js', 'packages/engine/view.js'], ['rules.generated.js', 'packages/protocol/src/rules.generated.js'],
  ['game.js', 'apps/web/src/game.js'], ['collect.js', 'apps/web/src/collect.js'], ['app.js', 'apps/web/src/app.js'],
];

/** Turn one ES module into a function body that returns its exports. @param {string} code @param {string} key */
export function wrap(code, key) {
  const names = [];
  let c = code.replace(/^import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"];?/gm, (_, list, path) => {
    const dep = path.split('/').pop();
    return `const {${list.replace(/\s+/g, ' ').trim()}} = __m[${JSON.stringify(dep)}];`;
  });
  if (/^import\b/m.test(c)) throw new Error(`${key}: unsupported import form`);
  c = c.replace(/^export\s*\{([^}]*)\};?/gm, (_, list) => { names.push(...list.split(',').map((x) => x.trim()).filter(Boolean)); return ''; });
  c = c.replace(/^export\s+(async\s+function|function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
  if (/^export\b/m.test(c)) throw new Error(`${key}: unsupported export form`);
  return `__m[${JSON.stringify(key)}] = (() => {\n${c}\nreturn { ${[...new Set(names)].join(', ')} };\n})();`;
}

/** The collector URL baked into the page, from FO_COLLECT_URL. Only a plain https address is accepted. */
export function collectUrl(raw = process.env.FO_COLLECT_URL ?? '') {
  const u = raw.trim();
  if (!u) return '';
  if (!/^https:\/\/[A-Za-z0-9.-]+(\/[A-Za-z0-9._~\-\/]*)?(\?[A-Za-z0-9._~\-=&]*)?$/.test(u)) throw new Error('FO_COLLECT_URL must be a plain https address');
  return u;
}

export function build({ collect = collectUrl() } = {}) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  let js = MODULES.map(([key, file]) => wrap(readFileSync(resolve(root, file), 'utf8'), key)).join('\n');
  if (!js.includes("/*FO_COLLECT_URL*/''")) throw new Error('collector placeholder missing from app.js');
  js = js.replace("/*FO_COLLECT_URL*/''", () => JSON.stringify(collect));
  if (/<\/script/i.test(js)) throw new Error('script text contains a closing script tag');
  const css = readFileSync(resolve(src, 'style.css'), 'utf8');
  const sprite = readFileSync(resolve(root, 'assets/icons/sprite.svg'), 'utf8').replace(/<\?xml[^>]*>\s*/, '');
  const html = readFileSync(resolve(src, 'index.html'), 'utf8')
    .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}\n</style>`)
    .replace('<!--SPRITE-->', () => sprite)
    .replace('<script type="module" src="app.js"></script>', () => `<script>\n{\nconst __m = {};\n${js}\n}\n</script>`);
  if (html.includes('src="app.js"') || html.includes('href="style.css"')) throw new Error('index.html placeholders not replaced');
  writeFileSync(resolve(out, 'index.html'), html);
  return { file: resolve(out, 'index.html'), bytes: Buffer.byteLength(html), collect };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = build();
  console.log(`built ${r.file}: ${(r.bytes / 1024).toFixed(0)} KB, one file${r.collect ? ', sends shared matches to the collector' : ', sends nothing'}`);
}
