// Bundle web/demo.js + the shared engine into ONE self-contained HTML file (dist/demo.html).
// Tiny module bundler for our own code only: each module becomes a function scope in a registry.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const order = [];
const seen = new Set();

function visit(file) {
  if (seen.has(file)) return;
  seen.add(file);
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/^import\s[^;]*?from\s+['"](\.[^'"]+)['"];?/gm)) visit(resolve(dirname(file), m[1]));
  order.push(file);
}

function transform(file) {
  let src = readFileSync(file, 'utf8');
  const id = (f) => relative(ROOT, f);
  // import { a, b as c } from './x.js'  |  import * as ns from './x.js'
  src = src.replace(/^import\s+\{([^}]*)\}\s+from\s+['"](\.[^'"]+)['"];?/gm, (_, names, p) =>
    `const {${names.replace(/\s+as\s+/g, ': ')}} = __mods[${JSON.stringify(id(resolve(dirname(file), p)))}];`);
  src = src.replace(/^import\s+\*\s+as\s+(\w+)\s+from\s+['"](\.[^'"]+)['"];?/gm, (_, ns, p) =>
    `const ${ns} = __mods[${JSON.stringify(id(resolve(dirname(file), p)))}];`);
  if (/^import\s/m.test(src)) throw new Error(`unsupported import in ${file}`);
  const exported = [...src.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|class)\s+(\w+)/gm)].map((m) => m[1]);
  src = src.replace(/^export\s+/gm, '');
  return `__mods[${JSON.stringify(id(file))}] = (() => {\n${src}\nreturn { ${exported.join(', ')} };\n})();`;
}

visit(resolve(ROOT, 'web/demo.js'));
const js = `(() => {\nconst __mods = {};\n${order.map(transform).join('\n')}\n})();`;
const css = readFileSync(resolve(ROOT, 'web/style.css'), 'utf8');
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Frontier Outpost</title>
<style>${css}</style>
</head>
<body>
<main id="app"></main>
<script>${js.replace(/<\/script/g, '<\\/script')}</script>
</body>
</html>
`;
mkdirSync(resolve(ROOT, 'dist'), { recursive: true });
writeFileSync(resolve(ROOT, 'dist/demo.html'), html);
console.log(`dist/demo.html (${(html.length / 1024).toFixed(1)} KB) from ${order.length} modules`);
