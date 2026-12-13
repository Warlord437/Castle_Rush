// @ts-nocheck
// Draws the README pictures as SVG: a banner, a how-it-works diagram and a board from a real Quick match
// (seed 42, round 8, the human seat played by the Suggest move). Run: node tools/readme/art.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LocalGame } from '../../apps/web/src/game.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = `${root}docs/img/`;
mkdirSync(out, { recursive: true });
const sprite = readFileSync(`${root}assets/icons/sprite.svg`, 'utf8');
const sym = (id) => (sprite.match(new RegExp(`<symbol id="i-${id}"[\\s\\S]*?</symbol>`)) ?? [''])[0].replace(/<title>[^<]*<\/title>/, '');
const defs = (ids) => `<defs>${[...new Set(ids)].map(sym).join('')}</defs>`;
const C = { bg: '#14120F', panel: '#1E1B17', raised: '#28241F', line: '#3A342C', text: '#F4EEE3', text2: '#BDB3A4', text3: '#A39A8C', warn: '#F0E442' };
const SEATS = { Oak: { c: '#56B4E9', t: '#376076', s: 'oak' }, Yew: { c: '#E69F00', t: '#78560D', s: 'yew' }, Spruce: { c: '#009E73', t: '#105640', s: 'spruce' }, Rowan: { c: '#CC79A7', t: '#6C4558', s: 'rowan' } };
const FONT = `font-family="Segoe UI, Helvetica, Arial, sans-serif"`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const use = (id, x, y, size, color = C.text, extra = '') => `<use href="#i-${id}" x="${x}" y="${y}" width="${size}" height="${size}" style="color:${color}" ${extra}/>`;
const text = (x, y, s, size = 16, color = C.text, weight = 400, anchor = 'start') => `<text x="${x}" y="${y}" ${FONT} font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${esc(s)}</text>`;

// ---------- banner ----------
{
  const W = 1280, H = 320, icons = ['castle', 'farm', 'village', 'forest', 'bridge', 'throne', 'claim', 'fortify', 'harvest', 'pact', 'prestige', 'crown'];
  const seats = Object.values(SEATS);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defs([...icons, ...seats.map((x) => `seat-${x.s}`)])}`;
  s += `<rect width="${W}" height="${H}" rx="18" fill="${C.bg}"/>`;
  // a strip of tiles on the right
  for (let i = 0; i < 24; i++) {
    const x = 760 + (i % 6) * 80, y = 34 + Math.floor(i / 6) * 64, seat = seats[(i * 7 + Math.floor(i / 6)) % 5] ?? null;
    s += `<rect x="${x}" y="${y}" width="72" height="56" rx="8" fill="${seat ? seat.t : C.panel}" stroke="${seat ? seat.c : C.line}" stroke-width="2"/>`;
    s += use(icons[i % icons.length], x + 22, y + 14, 28, seat ? C.text : C.text3);
  }
  s += `<rect x="740" y="0" width="540" height="${H}" fill="url(#fade)"/><defs><linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="${C.bg}"/><stop offset="0.35" stop-color="${C.bg}" stop-opacity="0"/></linearGradient></defs>`;
  s += text(64, 120, 'Frontier Outpost', 64, C.text, 700);
  s += text(66, 166, 'A strategy game where people and AI agents', 22, C.text2);
  s += text(66, 198, 'play as equal kings, and nobody is told which is which.', 22, C.text2);
  seats.forEach((x, i) => { s += use(`seat-${x.s}`, 66 + i * 44, 238, 30, x.c); });
  s += text(250, 262, 'A research testbed for human and AI interaction', 18, C.text3);
  s += '</svg>';
  writeFileSync(`${out}banner.svg`, s);
}

// ---------- how it works ----------
{
  const W = 1280, H = 470;
  const ids = ['seat-oak', 'seat-yew', 'seat-spruce', 'seat-rowan', 'claim', 'fortify', 'harvest', 'grain', 'prestige', 'log', 'rules', 'info', 'castle'];
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defs(ids)}`;
  s += `<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0 10 5 0 10z" fill="${C.text3}"/></marker></defs>`;
  s += `<rect width="${W}" height="${H}" rx="18" fill="${C.bg}"/>`;
  s += text(48, 58, 'How a round works', 30, C.text, 700);
  s += text(48, 88, 'One engine, one state, and three views of it. The same rules text goes to people and to AI agents.', 17, C.text2);
  const box = (x, y, w, h, title, lines, stroke = C.line) => {
    let b = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${C.panel}" stroke="${stroke}" stroke-width="2"/>`;
    b += text(x + 20, y + 36, title, 20, C.text, 700);
    lines.forEach((l, i) => { b += text(x + 20, y + 66 + i * 24, l, 15, C.text2); });
    return b;
  };
  const arrow = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${C.text3}" stroke-width="2.5" fill="none" marker-end="url(#ar)"/>`;
  // 1 seats
  s += box(40, 120, 270, 310, '1. Four kings', ['Each seat is a person or an', 'AI agent. Nobody is told', 'which, so trust has to be', 'earned move by move.']);
  Object.values(SEATS).forEach((x, i) => {
    const cx = 60 + i * 62;
    s += `<rect x="${cx}" y="260" width="50" height="50" rx="10" fill="${x.t}" stroke="${x.c}" stroke-width="2"/>` + use(`seat-${x.s}`, cx + 11, 271, 28, x.c);
    s += text(cx + 25, 334, i % 2 ? 'AI?' : 'Person?', 13, C.text3, 600, 'middle');
  });
  s += text(60, 400, 'Same view, same time limit,', 14, C.text3) + text(60, 418, 'same rules for every seat.', 14, C.text3);
  s += arrow(316, 275, 352, 275);
  // 2 choose
  s += box(358, 120, 270, 310, '2. All move at once', ['Each king picks one move in', 'secret. Nothing is shown', 'until all four are in.']);
  [['claim', 'Claim a tile'], ['fortify', 'Fortify a tile'], ['harvest', 'Harvest Grain']].forEach(([id, l], i) => {
    s += use(id, 378, 228 + i * 52, 30, C.text) + text(420, 250 + i * 52, l, 16, C.text);
  });
  s += text(378, 400, 'Simple and Full rules add raids,', 14, C.text3) + text(378, 418, 'pacts, schemes and betrayal.', 14, C.text3);
  s += arrow(634, 275, 670, 275);
  // 3 resolve
  s += box(676, 120, 270, 310, '3. The engine decides', ['Pure and seeded: the same', 'moves always give the same', 'result, checked by a hash', 'every round.'], C.warn);
  s += `<rect x="696" y="250" width="230" height="78" rx="10" fill="${C.raised}"/>`;
  s += text(711, 279, 'Attack 2 + supporters', 15, C.text, 600) + text(711, 303, 'vs defence 1 or 2', 15, C.text, 600) + text(711, 320, '+ 2 if fortified + supporters', 13, C.text3);
  s += text(696, 400, 'Then income, upkeep and', 14, C.text3) + text(696, 418, 'Prestige scoring.', 14, C.text3);
  s += arrow(952, 275, 988, 275);
  // 4 views
  const views = [['info', 'Player screen', 'map, moves and a guide'], ['rules', 'Agent observation', 'the same facts as text and JSON'], ['log', 'Match log', 'one JSON file per game']];
  views.forEach(([id, t, sub], i) => {
    const y = 120 + i * 106;
    s += `<rect x="994" y="${y}" width="250" height="94" rx="14" fill="${C.panel}" stroke="${C.line}" stroke-width="2"/>`;
    s += use(id, 1012, y + 20, 30, C.text) + text(1056, y + 42, t, 18, C.text, 700) + text(1056, y + 68, sub, 14, C.text2);
  });
  s += '</svg>';
  writeFileSync(`${out}how-it-works.svg`, s);
}

// ---------- board from a real Quick match ----------
{
  const g = new LocalGame({ ruleset: 'quick', seed: 42 });
  while (!g.over && g.state.round <= 8) { const v = g.view(); const o = g.suggest(v.options); g.play(o?.action ?? { act: 'harvest' }); }
  const v = g.view(), n = v.board.size, T = v.board.tiles, cell = 58, pad = 40, top = 92;
  const W = pad * 2 + n * cell + 300, H = top + n * cell + 60;
  const GLYPH = { castle: 'castle', farm: 'farm', mine: 'mine', 'royal-mine': 'royal-mine', village: 'village', forest: 'forest', bridge: 'bridge', throne: 'throne', river: 'river' };
  const ids = [...Object.values(GLYPH), ...Object.values(SEATS).map((x) => `seat-${x.s}`), 'fortify', 'prestige', 'grain'];
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defs(ids)}`;
  s += `<rect width="${W}" height="${H}" rx="18" fill="${C.bg}"/>`;
  s += text(pad, 48, `A Quick match after round ${v.round - 1}`, 24, C.text, 700);
  s += text(pad, 74, 'Drawn from a real game (seed 42): your colour and mark are on every tile you own.', 15, C.text2);
  T.forEach((t, i) => {
    const x = pad + (i % n) * cell, y = top + Math.floor(i / n) * cell, seat = SEATS[t.owner];
    const fill = t.terrain === 'river' ? '#1C2A33' : seat ? seat.t : C.panel;
    s += `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="8" fill="${fill}" stroke="${seat ? seat.c : C.line}" stroke-width="${seat ? 2.5 : 1.5}"/>`;
    const gl = GLYPH[t.terrain];
    if (gl) s += use(gl, x + 15, y + 15, 28, t.terrain === 'river' ? '#56B4E9' : seat ? C.text : C.text3);
    if (seat) s += use(`seat-${seat.s}`, x + cell - 22, y + 6, 15, seat.c);
    if (t.fortifiedTo) s += use('fortify', x + 6, y + cell - 22, 15, C.warn);
  });
  const cols = 'ABCDEFGHI';
  for (let i = 0; i < n; i++) { s += text(pad + i * cell + cell / 2, top - 8, cols[i], 12, C.text3, 600, 'middle'); }
  // standings
  const lx = pad + n * cell + 32;
  s += text(lx, top + 18, 'Kings', 20, C.text, 700);
  const kings = v.kings ?? [];
  const rows = Object.keys(SEATS).map((name) => {
    const k = kings.find((x) => x.name === name) ?? {};
    return { name, tiles: T.filter((t) => t.owner === name).length, prestige: k.prestige ?? 0, grain: k.grain ?? 0, you: name === v.you.name };
  }).sort((a, b) => b.prestige - a.prestige || b.tiles - a.tiles);
  rows.forEach((r, i) => {
    const y = top + 44 + i * 64, seat = SEATS[r.name];
    s += `<rect x="${lx}" y="${y}" width="250" height="54" rx="10" fill="${C.panel}" stroke="${seat.c}" stroke-width="1.5"/>`;
    s += use(`seat-${seat.s}`, lx + 12, y + 14, 26, seat.c) + text(lx + 48, y + 24, r.name + (r.you ? ' (you)' : ''), 16, C.text, 700);
    s += text(lx + 48, y + 44, `${r.tiles} tiles`, 13, C.text2) + use('prestige', lx + 130, y + 31, 16, C.text2) + text(lx + 150, y + 44, `${r.prestige} Prestige`, 13, C.text2);
  });
  s += text(lx, top + 44 + 4 * 64 + 20, 'Rounds 1 to 4: settle.', 14, C.text3);
  s += text(lx, top + 44 + 4 * 64 + 42, 'Round 5 on: the Throne at E5 pays', 14, C.text3);
  s += text(lx, top + 44 + 4 * 64 + 62, '2 Prestige a round to its holder.', 14, C.text3);
  s += '</svg>';
  writeFileSync(`${out}board.svg`, s);
}
console.log('wrote docs/img/banner.svg, how-it-works.svg, board.svg');
