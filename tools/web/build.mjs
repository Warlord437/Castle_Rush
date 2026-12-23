// Build the web client into ONE self-contained page, apps/web/dist/index.html: styles, icon sprite, engine, bots,
// rules text and the client script all inline. No bundler dependency: each ES module is wrapped in a function scope
// and its imports become lookups in a module table, in dependency order. One file loads anywhere a page can load.
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, cpSync, renameSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zip } from './zip.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const src = resolve(root, 'apps/web/src'), out = resolve(root, 'apps/web/dist');

// [module key, file]; keys are what the rewritten imports name (the import path's file name).
const MODULES = [
  ['rng.js', 'packages/engine/rng.js'], ['config_v1.js', 'packages/engine/config_v1.js'], ['names.js', 'packages/engine/names.js'],
  ['engine_v1.js', 'packages/engine/engine_v1.js'], ['bots_v1.js', 'packages/engine/bots_v1.js'], ['options.js', 'packages/engine/options.js'],
  ['view.js', 'packages/engine/view.js'], ['rules.generated.js', 'packages/protocol/src/rules.generated.js'],
  ['game.js', 'apps/web/src/game.js'], ['collect.js', 'apps/web/src/collect.js'], ['online.js', 'apps/web/src/online.js'], ['reveal.js', 'apps/web/src/reveal.js'], ['app.js', 'apps/web/src/app.js'],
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

/** Where the public site lives; the itch.io copy of the game links back to it. */
export const SITE = 'https://warlord437.github.io/Castle_Rush/';

/** The game as one page. `home` is the public site when this copy is served elsewhere (itch.io), else empty. */
export function page({ collect = collectUrl(), home = '' } = {}) {
  if (home && !/^https:\/\/[A-Za-z0-9.-]+\/([A-Za-z0-9._~-]+\/)*$/.test(home)) throw new Error('home must be a plain https address ending in /');
  let js = MODULES.map(([key, file]) => wrap(readFileSync(resolve(root, file), 'utf8'), key)).join('\n');
  if (!js.includes("/*FO_COLLECT_URL*/''")) throw new Error('collector placeholder missing from app.js');
  js = js.replace("/*FO_COLLECT_URL*/''", () => JSON.stringify(collect));
  if (!js.includes("/*FO_HOME*/''")) throw new Error('home placeholder missing from app.js');
  js = js.replace("/*FO_HOME*/''", () => JSON.stringify(home));
  if (/<\/script/i.test(js)) throw new Error('script text contains a closing script tag');
  const css = readFileSync(resolve(src, 'style.css'), 'utf8');
  const sprite = readFileSync(resolve(root, 'assets/icons/sprite.svg'), 'utf8').replace(/<\?xml[^>]*>\s*/, '');
  const html = readFileSync(resolve(src, 'index.html'), 'utf8')
    .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}\n</style>`)
    .replace('<!--SPRITE-->', () => sprite)
    .replace('<script type="module" src="app.js"></script>', () => `<script>\n{\nconst __m = {};\n${js}\n}\n</script>`);
  if (html.includes('src="app.js"') || html.includes('href="style.css"')) throw new Error('index.html placeholders not replaced');
  return html;
}

/** The game server the watch page reads finished matches from. */
export const SERVER = 'https://frontier-outpost.onrender.com';
const WATCH_MODULES = [
  ['rng.js', 'packages/engine/rng.js'], ['config_v1.js', 'packages/engine/config_v1.js'], ['names.js', 'packages/engine/names.js'],
  ['engine_v1.js', 'packages/engine/engine_v1.js'], ['options.js', 'packages/engine/options.js'], ['view.js', 'packages/engine/view.js'],
  ['replay.js', 'apps/web/src/replay.js'], ['watch.js', 'apps/web/src/watch.js'],
];

/** The public watch page as one file: replays of finished agent matches, the board rebuilt in the page by the engine. */
export function watchPage({ server = SERVER } = {}) {
  if (!/^https?:\/\/[A-Za-z0-9.:-]+$/.test(server)) throw new Error('server must be a plain address with no path');
  let js = WATCH_MODULES.map(([key, file]) => wrap(readFileSync(resolve(root, file), 'utf8'), key)).join('\n');
  if (!js.includes(`/*FO_SERVER*/'${SERVER}'`)) throw new Error('server placeholder missing from watch.js');
  js = js.replace(`/*FO_SERVER*/'${SERVER}'`, () => JSON.stringify(server));
  if (/<\/script/i.test(js)) throw new Error('script text contains a closing script tag');
  const sprite = readFileSync(resolve(root, 'assets/icons/sprite.svg'), 'utf8').replace(/<\?xml[^>]*>\s*/, '');
  const html = readFileSync(resolve(src, 'watch.html'), 'utf8')
    .replace('<!--SPRITE-->', () => sprite)
    .replace('<script type="module" src="watch.js"></script>', () => `<script>\n{\nconst __m = {};\n${js}\n}\n</script>`);
  if (html.includes('src="watch.js"')) throw new Error('watch.html placeholder not replaced');
  return html;
}

/** The itch.io package: a zip with the game as index.html, linking back to the public site. */
export function itchZip({ collect = collectUrl() } = {}) {
  return zip([{ name: 'index.html', data: page({ collect, home: SITE }) }]);
}

export function build({ collect = collectUrl() } = {}) {
  // Only the game file is replaced, so a site folder built beside it stays put. It is written to a scratch
  // folder and renamed into place, so two builds at once (tests run in parallel) never see a missing file.
  mkdirSync(out, { recursive: true });
  const html = page({ collect });
  const tmp = scratch();
  writeFileSync(resolve(tmp, 'index.html'), html);
  renameSync(resolve(tmp, 'index.html'), resolve(out, 'index.html'));
  rmSync(tmp, { recursive: true, force: true });
  return { file: resolve(out, 'index.html'), html, bytes: Buffer.byteLength(html), collect };
}

/** A fresh folder beside dist (same disk, so rename is atomic), unique to this build. */
function scratch() {
  const d = resolve(root, 'apps/web/.build-tmp', `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  mkdirSync(d, { recursive: true });
  return d;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The Quick rules' Actions paragraph cut into one text per move, plus the goal, so the intro page quotes the one rules file. */
export function quickRulesText(card) {
  const paras = card.split(/\n\n+/);
  const para = (lead) => { const p = paras.find((x) => x.startsWith(lead)); if (!p) throw new Error(`rules card has no "${lead}" paragraph`); return p.slice(lead.length).trim(); };
  const sentences = para('Actions.').split(/(?<=\.)\s+/);
  const move = (word) => {
    const i = sentences.findIndex((x) => x.startsWith(word));
    if (i < 0) throw new Error(`rules card says nothing about ${word}`);
    const out = [sentences[i]];
    for (let j = i + 1; j < sentences.length && !/^(Claim|Fortify|Harvest|Wait)\b/.test(sentences[j]); j++) out.push(sentences[j]);
    return out.join(' ');
  };
  const goal = para('Players and goal.').split(/(?<=\.)\s+/).find((x) => /Prestige/.test(x));
  if (!goal) throw new Error('rules card does not say how to win');
  return { claim: move('Claim'), fortify: move('Fortify'), harvest: move('Harvest'), goal };
}

/** The numbers the intro page's picture guide shows, read from the same Quick rules card (it throws if the wording moves). */
export function quickNumbers(card) {
  const get = (re, what) => { const m = card.match(re); if (!m) throw new Error(`rules card no longer says ${what}`); return m.slice(1).map(Number); };
  const [rounds] = get(/for (\d+) rounds/, 'how many rounds');
  const [size, size2] = get(/The board is (\d+) by (\d+)/, 'the board size');
  const words = { Two: 2, Three: 3, Four: 4, Five: 5, Six: 6 }, kw = card.match(/(\w+) kings share one kingdom/)?.[1];
  if (!kw || !(kw in words)) throw new Error('rules card no longer says how many kings');
  const [claimNeutral, claimOwned] = get(/costs (\d+) Grain if neutral and (\d+) Grain if another king/, 'what a claim costs');
  const [fortCost, fort] = get(/Fortify one of your tiles for (\d+) Grain\. It defends at (\d+) more/, 'what Fortify does');
  if (!/Harvest for free, and your linked tiles pay twice/.test(card)) throw new Error('rules card no longer says Harvest pays twice');
  const [pay] = get(/a castle, a farm or a village pays (\d+) Grain/, 'what a tile pays');
  const [attack] = get(/A claim attacks at (\d+)/, 'the attack');
  const [defOwned, defStrong, defFortBonus] = get(/An owned tile defends at (\d+), or (\d+) for forests and villages, plus (\d+) if fortified/, 'the defence');
  if (defFortBonus !== fort) throw new Error('rules card gives two different Fortify bonuses');
  const [tieRound] = get(/From round (\d+) an attack equal to the defence also takes it/, 'when a tie takes');
  const [s1, s2, s3] = get(/At the end of rounds (\d+), (\d+) and (\d+) you score/, 'when Prestige is scored');
  const [perPoint, tilesPer, village] = get(/you score (\d+) for every (\d+) tiles you own.*?plus (\d+) for each village/, 'how Prestige is scored');
  const [throne, throneFrom] = get(/Holding the Throne at the end of a round scores (\d+), from round (\d+) on/, 'what the Throne scores');
  if (perPoint !== 1) throw new Error('the picture guide assumes 1 Prestige per group of tiles');
  if (s3 !== rounds) throw new Error('the picture guide assumes the last score is on the last round');
  return { rounds, kings: words[kw], tiles: size * size2, claimNeutral, claimOwned, fortCost, fort, harvest: 2, harvestPay: pay * 2, attack, defNeutral: 0, defOwned, defStrong, defFort: defOwned + fort, tieRound, s1, s2, s3, tilesPer, village, throne, throneFrom };
}

/**
 * A small round table seen from above, four seats, each a person (p), an agent (a) or unknown (?),
 * for the research pictures. `code` is four of those letters, read clockwise from the top.
 */
export function miniTable(code) {
  if (!/^[pa?]{4}$/.test(code)) throw new Error(`bad table code ${code}`);
  const at = [[60, 16], [104, 60], [60, 104], [16, 60]], seat = ['oak', 'yew', 'spruce', 'rowan'];
  const glyph = { p: 'g-person', a: 'g-agent', '?': 'g-unknown' };
  const seats = [...code].map((c, i) => { const [x, y] = at[i];
    return `<circle class="seat ${seat[i]}" cx="${x}" cy="${y}" r="15"/><use href="#${glyph[c]}" class="gl" x="${x - 10}" y="${y - 10}" width="20" height="20"/>`; }).join('');
  return `<svg class="tbl" viewBox="0 0 120 120" aria-hidden="true"><circle class="board" cx="60" cy="60" r="30"/><use href="#i-crown" class="mid" x="50" y="50" width="20" height="20"/>${seats}</svg>`;
}

/** The round track under "How you win": one cell a round, a star on the scoring rounds. */
export function roundTrack(n) {
  const cells = [];
  for (let r = 1; r <= n.rounds; r++) {
    const score = r === n.s1 || r === n.s2 || r === n.s3, last = r === n.s3, throne = r >= n.throneFrom;
    cells.push(`<li class="${[score && 'score', last && 'last', throne && 'throne'].filter(Boolean).join(' ')}" style="--i:${r}"><span>${r}</span>${score ? `<svg><use href="#i-prestige"/></svg>${last ? '<em>×2</em>' : ''}` : ''}</li>`);
  }
  return cells.join('');
}

/** The board the intro page draws in 3D: a real Quick match (seed 42) after round 8, played by the Suggest move. */
export async function landingMap() {
  const { LocalGame } = await import('../../apps/web/src/game.js');
  const g = new LocalGame({ ruleset: 'quick', seed: 42 });
  while (!g.over && g.state.round <= 8) { const v = g.view(); const o = g.suggest(v.options); g.play(o?.action ?? { act: 'harvest' }); }
  const v = g.view(), seats = v.kings.map((k) => k.name);
  return { n: v.board.size, tiles: v.board.tiles.map((t) => ({ t: t.terrain, o: t.owner == null ? null : seats.indexOf(t.owner), f: !!t.fortifiedTo })) };
}

/** The whole Pages site in apps/web/dist/site: the intro page (index.html), the game (play.html) and the 3D files. */
export async function buildSite({ collect = collectUrl(), dir = resolve(out, 'site') } = {}) {
  const game = build({ collect });
  const land = resolve(root, 'apps/web/landing');
  // Build into a scratch folder, then swap it in, so a parallel build never reads a half-made site.
  const site = resolve(scratch(), 'site');
  mkdirSync(resolve(site, 'img'), { recursive: true });
  writeFileSync(resolve(site, 'play.html'), game.html);
  writeFileSync(resolve(site, 'watch.html'), watchPage());
  for (const f of ['landing.js', 'scene.js', 'board.js', 'sizes.html']) copyFileSync(resolve(land, f), resolve(site, f));
  cpSync(resolve(land, 'vendor'), resolve(site, 'vendor'), { recursive: true });
  copyFileSync(resolve(root, 'docs/img/board.svg'), resolve(site, 'img/board.svg'));
  const { RULES } = await import('../../packages/protocol/src/rules.generated.js');
  const r = quickRulesText(RULES.rulesets.quick.card), num = quickNumbers(RULES.rulesets.quick.card);
  const sprite = readFileSync(resolve(root, 'assets/icons/sprite.svg'), 'utf8').replace(/<\?xml[^>]*>\s*/, '');
  const map = JSON.stringify(await landingMap());
  let html = readFileSync(resolve(land, 'index.html'), 'utf8');
  for (const [k, v] of Object.entries({ SPRITE: sprite, CLAIM: esc(r.claim), FORTIFY: esc(r.fortify), HARVEST: esc(r.harvest), GOAL: esc(r.goal), MAP: map })) {
    if (!html.includes(`<!--${k}-->`)) throw new Error(`landing page has no <!--${k}--> placeholder`);
    html = html.replace(`<!--${k}-->`, () => v);
  }
  html = html.replace('<!--TRACK-->', () => roundTrack(num));
  html = html.replace(/<!--T:([pa?]{4})-->/g, (_, c) => miniTable(c));
  html = html.replace(/<!--N:(\w+)-->/g, (_, k) => { if (!(k in num)) throw new Error(`landing page asks for unknown number ${k}`); return String(num[k]); });
  writeFileSync(resolve(site, 'index.html'), html);
  writeFileSync(resolve(site, '.nojekyll'), '');
  // The itch.io package, ready to download from the site and upload there (docs/ITCHIO.md).
  mkdirSync(resolve(site, 'itch'), { recursive: true });
  writeFileSync(resolve(site, 'itch/frontier-outpost-itch.zip'), itchZip({ collect }));
  // The agent guide beside the intro page too, so an agent sent to the site finds it; it points at the game server.
  const { agentGuide } = await import('../../apps/server/src/guide.js');
  writeFileSync(resolve(site, 'llms.txt'), agentGuide({ base: SERVER, fillMs: 30000, windowMs: 60000, avaFillMs: 120000 }));
  // The MCP server card beside it, for tools that look on the website; the server serves the same card at its own root.
  const { serverCard } = await import('../../apps/server/src/mcp.js');
  mkdirSync(resolve(site, '.well-known/mcp'), { recursive: true });
  writeFileSync(resolve(site, '.well-known/mcp/server-card.json'), JSON.stringify(serverCard(SERVER), null, 1));
  // Move any old site aside, then rename ours in; if another build slips its site in first, try again.
  for (let tries = 0; ; tries++) {
    const old = resolve(scratch(), 'old');
    try { renameSync(dir, old); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    rmSync(resolve(old, '..'), { recursive: true, force: true });
    try { renameSync(site, dir); break; } catch (e) { if (!['ENOTEMPTY', 'EEXIST'].includes(e.code) || tries > 20) throw e; }
  }
  rmSync(resolve(site, '..'), { recursive: true, force: true });
  return { dir, game };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { dir, game: r } = await buildSite();
  console.log(`built ${r.file}: ${(r.bytes / 1024).toFixed(0)} KB, one file${r.collect ? ', sends shared matches to the collector' : ', no server calls until someone plays online'}`);
  console.log(`built the site in ${dir}: intro page index.html, game play.html, itch.io package itch/frontier-outpost-itch.zip`);
}
