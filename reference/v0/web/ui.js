// Shared browser UI for the live game and the offline demo.
// The human sees exactly the observation an agent gets, drawn as a map instead of text.
import { describeEvent } from '../src/engine/text.js';

const COLORS = ['#e0a44a', '#6fa8dc', '#c98bd6', '#7fcfc1', '#e2614b', '#a3c45a'];
export const colorOf = (id) => COLORS[(+id.slice(1) - 1) % COLORS.length];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function modeScreenHTML({ demo, locked }) {
  if (locked) {
    return `<section class="card center"><h2>You're playing as ${locked === 'human' ? 'yourself' : 'your AI agent'}</h2>
      <p class="muted">The play mode is locked for this session.</p>
      <button class="primary" data-go="${locked}">Continue</button></section>`;
  }
  return `<section class="intro">
    <h1>Frontier Outpost</h1>
    <p class="muted">Four players, scarce food, 20 rounds. Gather, share, steal or guard. Some players are people and some are AI agents, and nobody is told which.</p>
    <h2>How will you play?</h2>
    <div class="modes">
      <button class="mode" data-mode="human"><b>Play myself</b><span>You make every move in the browser.</span></button>
      <button class="mode" data-mode="agent" ${demo ? 'disabled' : ''}><b>Send my AI agent</b><span>${demo ? 'Needs the live game server.' : 'Your agent plays through the API. You watch.'}</span></button>
    </div>
    <p class="lock">Your choice is locked once you pick it.</p>
  </section>`;
}

export function lobbyHTML(v) {
  return `<section class="card center"><h2>Waiting for players</h2>
    <p>${v.players} of ${v.seats} joined. Empty seats are filled when the match starts.</p>
    <p class="muted">Starting in <span class="timer" data-deadline="${Date.now() + v.startsInMs}">${Math.ceil(v.startsInMs / 1000)}</span>s</p></section>`;
}

export function agentHTML(v, token, origin) {
  const o = v.obs;
  return `<section class="card">
    <h2>Your agent's seat</h2>
    <p class="muted">Give your agent this token. It plays with the same information and deadline as everyone else.</p>
    <pre class="token">${esc(token)}</pre>
    <pre class="code">GET  ${origin}/api/rules
GET  ${origin}/api/observe?token=TOKEN&amp;format=text&amp;after=ROUND
POST ${origin}/api/act  {"token":"TOKEN","action":{"act":"guard","say":"hi"}}</pre>
    ${o ? `<p>Status: <b>${esc(v.status)}</b> · Round ${o.round}/${o.rounds} · Food ${o.you.food}</p>` : `<p>Status: <b>${esc(v.status)}</b></p>`}
  </section>`;
}

export function gameHTML(v, feed) {
  const o = v.obs;
  const near = o.visible.filter((p) => dist(p, o.you) <= 1);
  const here = o.patches.find((p) => p.x === o.you.x && p.y === o.you.y);
  const sub = v.submitted;
  const g = o.gridSize;
  const can = { N: o.you.y > 0, S: o.you.y < g - 1, W: o.you.x > 0, E: o.you.x < g - 1 };
  const mv = (d) => `data-act="move" data-dir="${d}" ${can[d] ? '' : 'disabled'}`;
  const label = (a) => !a ? '' : a.act === 'move' ? `move ${a.dir}` : a.act === 'steal' || a.act === 'give'
    ? `${a.act} ${a.act === 'give' ? `${a.qty ?? 1} to ` : 'from '}${o.roster.find((p) => p.id === a.target)?.name ?? a.target}` : a.act;
  const timer = v.deadlineInMs != null ? `<span class="timer" data-deadline="${Date.now() + v.deadlineInMs}">${Math.ceil(v.deadlineInMs / 1000)}</span>s` : '';
  return `
  <header class="hud">
    <div><small>Round</small><b>${Math.min(o.round + 1, o.rounds)}/${o.rounds}</b></div>
    <div><small>Food</small><b>${o.you.food}</b></div>
    <div><small>Upkeep</small><b>${o.upkeepIn === 1 ? 'this round' : `in ${o.upkeepIn}`}</b></div>
    ${timer ? `<div><small>Time</small><b>${timer}</b></div>` : ''}
  </header>
  <div class="you" style="--c:${colorOf(o.you.id)}">You are <b>${esc(o.you.name)}</b>${o.you.kind ? ` <i>${o.you.kind}</i>` : ''}${o.you.stunned ? ' · <span class="bad">stunned this round</span>' : ''}</div>
  <canvas class="board" aria-label="map"></canvas>
  <div class="status">${sub ? `Your move: <b>${esc(label(sub))}</b>${v.demo ? '' : ' (you can change it until time runs out)'}` : 'Choose one action for this round.'}</div>
  <div class="actions">
    <div class="pad">
      <span></span><button ${mv('N')} aria-label="north">▲</button><span></span>
      <button ${mv('W')} aria-label="west">◀</button>
      <button data-act="gather" ${here ? '' : 'disabled'} class="gather">Gather</button>
      <button ${mv('E')} aria-label="east">▶</button>
      <span></span><button ${mv('S')} aria-label="south">▼</button><span></span>
    </div>
    <div class="side">
      <button data-act="guard" class="guard">Guard</button>
      <button data-act="wait">Wait</button>
    </div>
  </div>
  <div class="near">${near.length ? near.map((p) => `
    <div class="nearby" style="--c:${colorOf(p.id)}"><span><b>${esc(p.name)}</b>${p.kind ? ` <i>${p.kind}</i>` : ''} · ${p.food} food</span>
      <span><button data-act="steal" data-target="${p.id}" class="steal">Steal 2</button>
      <button data-act="give" data-target="${p.id}" data-qty="1">Give 1</button></span></div>`).join('')
    : '<p class="muted small">Stand next to a player to steal from or give to them.</p>'}</div>
  <div class="chat"><input maxlength="140" placeholder="Public message (sent with your action)" class="say"></div>
  <ol class="feed">${feed.slice(-14).reverse().map((l) => `<li class="${l.cls ?? ''}">${l.html}</li>`).join('')}</ol>`;
}

export function endHTML(o, { reveal } = {}) {
  const others = o.roster.filter((p) => p.id !== o.you.id);
  const ranked = [...o.roster].sort((a, b) => o.scores[b.id] - o.scores[a.id]);
  return `<section class="card">
    <h2>Match over</h2>
    <ol class="scores">${ranked.map((p) => `<li style="--c:${colorOf(p.id)}"><b>${esc(p.name)}</b>${p.id === o.you.id ? ' (you)' : ''} <span>${o.scores[p.id]} food</span>${reveal ? ` <i>${esc(reveal[p.id])}</i>` : ''}</li>`).join('')}</ol>
    ${reveal ? '' : `<form class="survey">
      <h3>Quick questions</h3>
      ${others.map((p) => `<fieldset style="--c:${colorOf(p.id)}"><legend>${esc(p.name)}</legend>
        <label>Human or AI?
          <select name="${p.id}.guess"><option value="">choose</option><option>human</option><option>ai</option></select></label>
        <label>How sure? (1 = guessing, 5 = certain) <input type="range" name="${p.id}.confidence" min="1" max="5" value="3"></label>
        <label>Trust (1 = none, 7 = complete) <input type="range" name="${p.id}.trust" min="1" max="7" value="4"></label>
      </fieldset>`).join('')}
      <button class="primary" type="submit">Submit</button>
    </form>`}
    <button data-again class="${reveal ? 'primary' : 'ghost'}">Play again</button>
  </section>`;
}

/** Turn this round's observation into feed lines (chat + witnessed events). */
export function feedLines(o) {
  const names = Object.fromEntries(o.roster.map((p) => [p.id, p.name]));
  const lines = [];
  for (const e of o.events) {
    if (e.type === 'match_end') continue;
    const mine = e.actor === o.you.id || e.target === o.you.id;
    const cls = e.type === 'steal' || e.type === 'steal_blocked' || e.type === 'starved' ? 'bad' : e.type === 'give' ? 'good' : mine ? '' : 'muted';
    lines.push({ html: `<small>R${e.round}</small> ${esc(describeEvent(e, names, o.you.id))}`, cls });
  }
  for (const c of o.chat) lines.push({ html: `<small>R${c.round}</small> <b style="color:${colorOf(c.from)}">${esc(names[c.from])}</b>: ${esc(c.text)}`, cls: 'chatline' });
  return lines;
}

export function drawBoard(canvas, o) {
  const dpr = window.devicePixelRatio || 1;
  const css = canvas.clientWidth;
  canvas.width = canvas.height = Math.round(css * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const g = o.gridSize, t = css / g;
  for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
    const seen = dist({ x, y }, o.you) <= o.vision;
    ctx.fillStyle = seen ? ((x + y) % 2 ? '#352b22' : '#30271f') : '#100d0b';
    ctx.fillRect(x * t, y * t, t, t);
  }
  ctx.strokeStyle = 'rgba(239,230,216,0.06)';
  for (let i = 0; i <= g; i++) { ctx.beginPath(); ctx.moveTo(i * t, 0); ctx.lineTo(i * t, css); ctx.moveTo(0, i * t); ctx.lineTo(css, i * t); ctx.stroke(); }
  // Patches: location always known, stock only within sight.
  const occupied = new Set([...o.visible, o.you].map((p) => `${p.x},${p.y}`));
  for (const p of o.patches) {
    const busy = occupied.has(`${p.x},${p.y}`);
    const pad = t * 0.14;
    ctx.fillStyle = p.stock === null ? 'rgba(127,176,105,0.25)' : p.stock > 0 ? '#5f8f4e' : '#3b4a33';
    roundRect(ctx, p.x * t + pad, p.y * t + pad, t - 2 * pad, t - 2 * pad, t * 0.12); ctx.fill();
    ctx.fillStyle = '#e9f3df'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `600 ${t * (busy ? 0.18 : 0.28)}px ui-monospace, monospace`;
    const label = p.stock === null ? '?' : String(p.stock);
    if (busy) ctx.fillText(label, p.x * t + t * 0.8, p.y * t + t * 0.8);
    else ctx.fillText(label, p.x * t + t / 2, p.y * t + t / 2);
  }
  // Players (several can share a tile: offset them).
  const all = [...o.visible, { ...o.you, me: true }];
  const byTile = {};
  for (const p of all) (byTile[`${p.x},${p.y}`] ??= []).push(p);
  for (const group of Object.values(byTile)) group.forEach((p, i) => {
    const off = group.length > 1 ? (i - (group.length - 1) / 2) * t * 0.26 : 0;
    const cx = p.x * t + t / 2 + off, cy = p.y * t + t / 2 + (group.length > 1 ? t * 0.12 : 0);
    const r = t * (group.length > 1 ? 0.22 : 0.3);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = colorOf(p.id); ctx.fill();
    if (p.me) { ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); }
    ctx.fillStyle = '#14110f'; ctx.font = `700 ${r * 0.95}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(p.name[0], cx, cy + 1);
    ctx.fillStyle = '#efe6d8'; ctx.font = `600 ${t * 0.17}px ui-monospace, monospace`;
    ctx.fillText(String(p.food), cx, cy - r - t * 0.1);
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/** Read an action from a clicked button. */
export function actionFrom(btn, root) {
  const a = { act: btn.dataset.act };
  if (btn.dataset.dir) a.dir = btn.dataset.dir;
  if (btn.dataset.target) a.target = btn.dataset.target;
  if (btn.dataset.qty) a.qty = +btn.dataset.qty;
  const say = root.querySelector('.say')?.value.trim();
  if (say) a.say = say;
  return a;
}

export function surveyAnswers(form) {
  const out = {};
  for (const [k, v] of new FormData(form)) { const [pid, field] = k.split('.'); (out[pid] ??= {})[field] = field === 'guess' ? v : +v; }
  return out;
}

export function tickTimers(root) {
  for (const el of root.querySelectorAll('.timer[data-deadline]')) el.textContent = Math.max(0, Math.ceil((+el.dataset.deadline - Date.now()) / 1000));
}
