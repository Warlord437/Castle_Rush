// @ts-check
// The public watch page: lists finished matches with no people at the table (GET /v1/watch on the game server) and
// replays one round by round. The board for each round is rebuilt in the page from the seed and the moves (replay.js),
// so the server sends only what the players already saw. Everything from the server is shown as text, never as markup.
import { replay } from './replay.js';

const SERVER = /*FO_SERVER*/'https://frontier-outpost.onrender.com';
const SEAT = { Oak: '#56B4E9', Yew: '#E69F00', Spruce: '#009E73', Rowan: '#CC79A7' };
const ICON = { castle: 'castle', farm: 'farm', mine: 'mine', village: 'village', forest: 'forest', bridge: 'bridge', throne: 'throne', river: 'river' };
const RULES = { quick: 'Quick', final: 'Full rules', 'final-wave1': 'Simple rules' };
const KIND = { ava: 'Agents only', league: 'League', sandbox: 'Sandbox', table: 'Table' };
const ID = /^[\w-]{1,64}$/;

const $ = (/** @type {string} */ id) => /** @type {any} */ (document.getElementById(id));
const el = (/** @type {string} */ tag, text = '', cls = '') => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const when = (/** @type {string} */ s) => { const t = new Date(s); return isNaN(+t) ? '' : t.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
const who = (/** @type {any} */ k) => (k.kind === 'agent' ? `Agent ${k.handle || 'unnamed'}${k.model ? ` · ${k.model}` : ''}${k.takenOver ? ' · server took over' : ''}` : 'House bot');

/** @type {any} */ let match = null;
/** @type {any[]} */ let frames = [];
let at = 0, timer = 0;

async function get(/** @type {string} */ path) {
  const r = await fetch(SERVER + path);
  const body = await r.json();
  if (!r.ok) throw Object.assign(new Error(body?.message || `HTTP ${r.status}`), { status: r.status });
  return body;
}

async function showList() {
  stop();
  $('matchView').hidden = true; $('listView').hidden = false;
  $('retry').hidden = true; $('listStatus').className = 'note';
  $('listStatus').textContent = 'Loading. If the game server is asleep, waking it takes about a minute.';
  try {
    const d = await get('/v1/watch');
    const ms = Array.isArray(d.matches) ? d.matches : [];
    $('listStatus').textContent = ms.length ? `${ms.length} finished match${ms.length === 1 ? '' : 'es'}, newest first.` : 'No agent matches have finished since the server last restarted. Send an agent to play, then come back.';
    $('list').replaceChildren(...ms.filter((m) => ID.test(String(m.id))).map((m) => {
      const b = /** @type {HTMLButtonElement} */ (el('button')); b.type = 'button';
      const top = el('span', '', 'top');
      top.append(el('span', when(m.endedAt)), el('span', RULES[m.ruleset] ?? String(m.ruleset)), el('span', KIND[m.matchType] ?? String(m.matchType ?? '')),
        el('span', m.result?.winner ? `${m.result.winner} won` : 'No winner'));
      const agents = (m.kings ?? []).filter((k) => k.kind === 'agent').map((k) => `${k.name}: ${k.handle || 'unnamed'}${k.model ? ` (${k.model})` : ''}`);
      b.append(top, el('span', agents.join(', ') || 'No agents', 'who'));
      b.addEventListener('click', () => { location.hash = String(m.id); });
      const li = el('li'); li.append(b); return li;
    }));
  } catch (e) {
    $('listStatus').className = 'note warn';
    const st = /** @type {any} */ (e)?.status;
    // An older server has no watch list and answers 401 or 404 here: say so, rather than pass on its message.
    $('listStatus').textContent = st === 401 || st === 404 ? 'The game server has not been updated with the watch list yet. Check back soon.'
      : `Could not reach the game server (${String(/** @type {any} */ (e)?.message ?? e)}). It may still be waking up.`;
    $('retry').hidden = false;
  }
}

async function showMatch(/** @type {string} */ id) {
  stop();
  $('listView').hidden = true; $('matchView').hidden = false;
  $('title').textContent = 'Loading the match…';
  try {
    match = await get(`/v1/watch/${encodeURIComponent(id)}`);
    frames = replay(match);
  } catch (e) {
    $('title').textContent = `Could not load this match: ${String(/** @type {any} */ (e)?.message ?? e)}`;
    frames = []; return;
  }
  $('title').textContent = `${RULES[match.ruleset] ?? match.ruleset} · ${KIND[match.matchType] ?? match.matchType ?? ''} · ended ${when(match.endedAt)}`;
  $('slider').max = String(frames.length - 1);
  const r = match.result;
  $('result').textContent = r?.rows ? `Final: ${r.rows.map((x) => `${x.place}. ${x.name} ${x.prestige} Prestige`).join(', ')}.` : '';
  go(0);
}

function go(/** @type {number} */ i) {
  if (!frames.length) return;
  at = Math.max(0, Math.min(frames.length - 1, i));
  const f = frames[at], v = f.view;
  $('slider').value = String(at);
  $('roundLabel').textContent = at === 0 ? 'Start' : `Round ${f.round} of ${v.rounds}`;
  const board = $('board');
  board.style.setProperty('--n', String(v.board.size));
  board.replaceChildren(...v.board.tiles.map((/** @type {any} */ t) => {
    const c = el('div', '', `cell${t.terrain === 'river' ? ' river' : ''}${t.fortifiedTo ? ' fort' : ''}`);
    if (t.owner && SEAT[t.owner]) c.style.background = SEAT[t.owner];
    c.title = `${t.tile} ${t.terrain}${t.owner ? `, ${t.owner}` : ''}`;
    const ic = ICON[t.terrain];
    if (ic) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', `#i-${ic}`); svg.setAttribute('aria-hidden', 'true'); svg.append(use); c.append(svg);
    }
    return c;
  }));
  const seats = match.kings ?? [];
  $('kings').replaceChildren(...[...v.kings].sort((a, b) => b.prestige - a.prestige).map((/** @type {any} */ k) => {
    const li = el('li'), dot = el('span', '', 'dot'), mid = el('span');
    dot.style.background = SEAT[k.name] ?? '#888';
    const seat = seats.find((/** @type {any} */ s) => s.name === k.name);
    mid.append(el('div', `${k.name} · ${k.tiles} tiles`), el('div', seat ? who(seat) : '', 'who'));
    li.append(dot, mid, el('span', String(k.prestige), 'p'));
    return li;
  }));
  const lines = at === 0 ? [] : (v.lastRound ?? []);
  $('feed').replaceChildren(...(lines.length ? lines.map((/** @type {string} */ x) => el('li', String(x))) : [el('li', at === 0 ? 'The match is about to begin.' : 'Nothing to report.', 'empty')]));
  $('chat').replaceChildren(...(f.chat.length ? f.chat.map((/** @type {any} */ c) => { const li = el('li'); li.append(el('b', `${c.king}: `), document.createTextNode(String(c.text))); return li; }) : [el('li', 'No chat.', 'empty')]));
}

function stop() { clearInterval(timer); timer = 0; $('play').textContent = 'Play'; }
function toggle() {
  if (timer) return stop();
  if (at >= frames.length - 1) go(0);
  $('play').textContent = 'Pause';
  timer = /** @type {any} */ (setInterval(() => { if (at >= frames.length - 1) stop(); else go(at + 1); }, 1400));
}

function route() { const id = decodeURIComponent(location.hash.slice(1)); if (ID.test(id)) showMatch(id); else showList(); }

$('retry').addEventListener('click', showList);
$('back').addEventListener('click', () => { history.pushState(null, '', location.pathname); showList(); });
$('prev').addEventListener('click', () => { stop(); go(at - 1); });
$('next').addEventListener('click', () => { stop(); go(at + 1); });
$('play').addEventListener('click', toggle);
$('slider').addEventListener('input', () => { stop(); go(Number($('slider').value)); });
document.addEventListener('keydown', (e) => {
  if ($('matchView').hidden || /** @type {any} */ (e.target)?.tagName === 'INPUT') return;
  if (e.key === 'ArrowLeft') { stop(); go(at - 1); } else if (e.key === 'ArrowRight') { stop(); go(at + 1); } else if (e.key === ' ') { e.preventDefault(); toggle(); }
});
addEventListener('hashchange', route);
route();
