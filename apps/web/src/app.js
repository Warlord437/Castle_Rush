// Frontier Outpost web client: renders the view model from game.js and turns clicks into one engine action a round.
import { LocalGame, RULESETS, NAMES } from './game.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (id, cls = 'i') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);

const SEATS = {
  Oak: { c: '#56B4E9', t: '#376076', s: 'oak' }, Yew: { c: '#E69F00', t: '#78560D', s: 'yew' },
  Spruce: { c: '#009E73', t: '#105640', s: 'spruce' }, Rowan: { c: '#CC79A7', t: '#6C4558', s: 'rowan' },
};
const tok = (name, cls = 'tok') => (name === 'the lord' ? icon('lord', cls) : SEATS[name] ? `<svg class="${cls}" style="color:${SEATS[name].c}" aria-hidden="true"><use href="#i-seat-${SEATS[name].s}"/></svg>` : '');
const GLYPH = { castle: 'castle', farm: 'farm', mine: 'mine', village: 'village', forest: 'forest', bridge: 'bridge', throne: 'throne', river: 'river' };
const YIELD = { castle: 'Pays 1 Grain and 1 Gold. Can never be taken.', farm: 'Pays 1 Grain.', mine: 'Pays 1 Gold.', village: 'Pays 1 Grain and 1 Gold.', throne: 'Pays 1 Gold, and 2 Prestige a round from round 9 to whoever holds it.', plain: 'Pays nothing.', forest: 'Pays nothing.', bridge: 'Pays nothing. Links land across the river.', river: 'Cannot be owned or crossed.' };
const ACTS = [
  ['claim', 'Claim', 'claim'], ['fortify', 'Fortify', 'fortify'], ['support', 'Support', 'support'], ['harvest', 'Harvest', 'harvest'],
  ['raid', 'Raid', 'raid'], ['court', 'Court', 'court'], ['scheme', 'Scheme', 'scheme'], ['wait', 'Wait', 'wait'],
];
const COL = 'ABCDEFGHI';

let game = null;
let ui = fresh();
let rounds = []; // [{ round, lines }] for the match log
let changed = new Set();
let focusTile = 40;

function fresh() {
  return { type: null, tile: null, option: null, sig: 'none', king: null, stance: 'ally', pact: null, wedding: null, accept: new Set(), decline: new Set(), hover: null };
}

// ---------- start ----------
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

function openStart() {
  const cur = store.get('fo-ruleset') ?? 'final-wave1';
  $('#rulesets').innerHTML = '<legend class="sub">Rules</legend>' + Object.entries(RULESETS).map(([k, r]) =>
    `<label><input type="radio" name="rs" value="${k}" ${k === cur ? 'checked' : ''}><b>${esc(r.label)}</b><span>${esc(r.note)}</span></label>`).join('');
  $('#start').showModal();
}
$('#startform').addEventListener('submit', (e) => {
  e.preventDefault();
  const rs = /** @type {HTMLInputElement} */ (document.querySelector('input[name=rs]:checked'))?.value ?? 'final-wave1';
  store.set('fo-ruleset', rs);
  $('#start').close();
  newGame(rs);
});
function newGame(rs) {
  game = new LocalGame({ ruleset: rs, seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 });
  ui = fresh(); rounds = []; changed = new Set();
  render();
}

// ---------- render ----------
function render() {
  if (!game) return;
  const v = game.view();
  renderTop(v); renderBanner(v); renderKings(v); renderFeed(v); renderBoard(v); renderTileCard(v);
  renderYou(v); renderOffers(v); renderActs(v); renderOpts(v); renderSignal(v); renderLock(v);
}

function renderTop(v) {
  const cfg = game.config, [, e2, e3] = cfg.eraStarts;
  $('#round').textContent = v.status === 'over' ? 'Match over' : `Round ${v.round} of ${v.rounds}`;
  const eraName = ['', 'Settle', 'Contest', 'Collapse'][v.era];
  $('#eraline').textContent = `Era ${v.era} ${eraName} · ends after round ${v.eraEnds}. You are ${v.you.name}.`;
  const eras = [['Settle', 1, e2 - 1], ['Contest', e2, e3 - 1], ['Collapse', e3, cfg.rounds]];
  $('#eras').innerHTML = eras.map(([n, a, b], i) => `<li class="${i + 1 < v.era ? 'past' : i + 1 === v.era ? 'now' : ''}">${n} ${a}–${b}</li>`).join('');
  const t = v.throne;
  const l2 = t.sealed ? `Nobody can claim it before round ${e2}` : v.round >= t.countFrom
    ? `Crown ${t.crownHolder ? t.crownCount : 0} of ${t.toWin}${t.crownHolder ? ` · ${t.crownHolder}` : ''}` : `Crown count starts round ${t.countFrom}`;
  $('#throne').innerHTML = `${icon('throne')}<div><b>Throne: ${esc(t.holder ? cap(t.holder) : 'open')}</b><span>${esc(l2)}</span></div>`;
  const p = v.peace;
  let pc = '', w = false;
  if (p) {
    if (p.invaded) pc = `<b>Invasion</b><span>${v.lord ? `The lord holds ${v.lord.tiles} tiles` : 'The lord is gone'}</span>`;
    else if (p.fights === 0 && v.round <= p.by) { w = true; pc = '<b>Fights between kings: 0</b><span>If still 0 after round 12, a foreign lord invades</span>'; }
    else pc = `<b>No invasion this match</b><span>${p.fights} fights by round ${Math.min(v.round, p.by)}</span>`;
  }
  $('#peace').className = `chip${w ? ' warn' : ''}`;
  $('#peace').innerHTML = p ? `${icon(w ? 'warning' : 'peace')}<div>${pc}</div>` : '';
}

function renderBanner(v) {
  const el = $('#banner');
  let cls = '', ic = 'info', title = '', body = '';
  const crown = v.throne.crownHolder && v.throne.crownCount >= 2 && v.status !== 'over';
  if (v.status === 'over') { const r = game.result(); title = `The match is over. ${r.winner ? `${cap(r.winner)} won.` : ''}`; body = 'Open New game to play again.'; ic = 'crown'; }
  else if (v.you.waylaid) { cls = 'alert'; ic = 'warning'; title = 'Your action is cancelled this round'; body = 'You were waylaid. You can still signal.'; }
  else if (crown) { cls = 'alert'; ic = 'crown'; title = `${v.throne.crownHolder} is ${v.throne.toWin - v.throne.crownCount} round from the crown`; body = `If ${v.throne.crownHolder} still holds E5 at the end of this round, ${v.throne.crownHolder} wins. Take the Throne or support whoever claims it.`; }
  else if (v.lord) {
    cls = 'lord'; ic = 'lord';
    const tgt = v.lord.target ? `He attacks ${v.lord.target}${v.lord.targetOwner && v.lord.targetOwner !== 'nobody' ? ` (${cap(v.lord.targetOwner)})` : ''} at ${v.lord.attack} this round.` : '';
    if (v.lord.kind === 'incursion') { title = `Foreign Incursion · leaves after round ${v.lord.leavesAfter}`; body = `${tgt} Retake bridge ${v.lord.bridge} and he leaves. His tiles defend at ${v.lord.tileDefence}; claiming them is free.`; }
    else { title = `Invasion · the foreign lord holds ${v.lord.tiles} tiles`; body = `${tgt} His tiles and the Throne defend at ${v.lord.throneDefence}; claiming them is free. Income and caps are halved while he holds land.`; }
  } else if (v.cards.length) { ic = 'card'; title = v.cards.map((c) => `${c.card}${c.hits !== 'everyone' ? ` hits ${c.hits}` : ''}`).join(' · '); body = 'A trouble card was drawn this round. See the rules for what it does.'; }
  else if (v.peace && !v.peace.invaded && v.peace.fights === 0 && v.round >= 9 && v.round <= v.peace.by) { cls = 'alert'; ic = 'warning'; title = 'No fights between kings yet'; body = `If none by the end of round ${v.peace.by}, a foreign lord invades in round ${v.peace.by + 1}.`; }
  else if (v.era === 1) { ic = 'farm'; title = 'Era 1 · Settle'; body = `Grow your land. The Throne opens in round ${game.config.eraStarts[1]}. Prestige is scored at the end of rounds 8, 16 and 24.`; }
  else if (v.era === 2) { ic = 'throne'; title = 'Era 2 · Contest'; body = 'The Throne pays 2 Prestige a round to whoever holds it. The era ends after round 16.'; }
  else { ic = 'crown'; title = 'Era 3 · Collapse'; body = `Hold the Throne at the end of ${v.throne.toWin} rounds in a row to be crowned. Equal attack now takes a tile.`; }
  el.className = `banner ${cls}`;
  el.innerHTML = `${icon(ic)}<div><b>${esc(title)}</b><p>${esc(body)}</p></div>`;
}

function renderKings(v) {
  const pactsOf = (n) => v.pacts.filter((p) => p.kings.includes(n));
  $('#kings').innerHTML = v.kings.map((k) => {
    const rec = [k.record.oaths && `${k.record.oaths} oath${k.record.oaths > 1 ? 's' : ''} broken`, k.record.reneged && `${k.record.reneged} reneged`, k.record.exposed && `${k.record.exposed} schemes exposed`].filter(Boolean);
    const pl = pactsOf(k.name).map((p) => `${cap(p.type)} with ${p.kings.find((x) => x !== k.name) === v.you.name ? 'you' : p.kings.find((x) => x !== k.name)} until round ${p.until}${p.leaving ? ' (ending)' : ''}`);
    if (v.throne.holder === k.name) pl.unshift('Holds the Throne');
    const st = k.you ? '' : `<div class="pills"><span class="pill">${icon(`stance-${k.stanceToYou.toLowerCase()}`, 'i s')}Toward you: ${k.stanceToYou}</span><span class="pill">Yours: ${k.yoursToThem}</span></div>`;
    return `<article class="king${k.you ? ' me' : ''}">
      <div class="r1">${tok(k.name)}<span class="nm">${esc(k.name)}${k.you ? ' (you)' : ''}</span><span class="pr">Prestige<b>${k.prestige}</b></span></div>
      <div class="st">Land ${k.tiles} · Grain ${k.grain}${k.gold == null ? '' : ` · Gold ${k.gold}`}${k.throneRounds ? ` · Throne ${k.throneRounds} rounds` : ''}</div>
      <div class="rec">${rec.length ? `${icon('oath-broken', 'i s')}Record: ${rec.join(' · ')}` : 'Record: clean'}</div>
      ${st}<div class="pact">${pl.length ? `${icon('pact', 'i s')}${esc(pl.join(' · '))}` : ''}</div>
    </article>`;
  }).join('');
}

function renderFeed(v) {
  $('#feedhead').textContent = v.round > 1 || v.status === 'over' ? `Last round (${v.status === 'over' ? v.round : v.round - 1})` : 'Last round';
  const lines = v.lastRound;
  $('#feed').innerHTML = lines.length ? lines.map((l) => {
    const who = Object.keys(SEATS).find((n) => l.startsWith(n)) ?? (/lord/i.test(l) ? 'the lord' : '');
    return `<li class="${l.startsWith(v.you.name) || /^You /.test(l) ? 'mine' : ''}">${who ? tok(who) : icon('info', 'tok')}<span>${esc(cap(l))}</span></li>`;
  }).join('') : '<li class="empty">Nothing has happened yet. Pick an action and end the round.</li>';
}

function optsOf(v, type) { return v.options.filter((o) => o.type === type); }
function legalTiles(v) { return ui.type ? new Set(optsOf(v, ui.type).map((o) => o.tile).filter(Boolean)) : new Set(); }

function renderBoard(v) {
  const n = v.board.size, T = v.board.tiles, legal = legalTiles(v);
  const byLabel = Object.fromEntries(T.map((t) => [t.tile, t]));
  const bounty = Object.fromEntries(v.board.bounties.map((b) => [b.tile, b]));
  const royal = game.board.royal;
  const html = T.map((t, i) => {
    const x = i % n, y = Math.floor(i / n), seat = SEATS[t.owner], lord = t.owner === 'the lord';
    const nb = [[0, -1, 'top'], [1, 0, 'right'], [0, 1, 'bottom'], [-1, 0, 'left']];
    const style = [];
    if (seat) {
      style.push(`background:${seat.t}`);
      for (const [dx, dy, side] of nb) {
        const xx = x + dx, yy = y + dy, o = xx < 0 || yy < 0 || xx >= n || yy >= n ? null : T[yy * n + xx].owner;
        if (o !== t.owner) style.push(`border-${side}-color:${seat.c}`);
      }
    }
    const g = t.terrain === 'mine' && royal[i] ? 'royal-mine' : GLYPH[t.terrain];
    const cls = ['tile', t.terrain === 'river' ? 'river' : '', lord ? 'lord' : '', t.terrain === 'castle' ? 'castle' : '',
      legal.has(t.tile) ? 'legal' : '', ui.option?.tile === t.tile ? 'sel' : '', v.lord?.target === t.tile ? 'target' : '', changed.has(t.tile) ? 'changed' : ''].filter(Boolean).join(' ');
    const own = seat ? `<svg class="own" style="color:${seat.c}" aria-hidden="true"><use href="#i-seat-${seat.s}"/></svg>${t.terrain === 'castle' ? `<span class="ltr">${t.owner[0]}</span>` : ''}` : '';
    const tr = v.lord?.target === t.tile ? icon('target', 'tr') : lord ? icon('lord', 'tr') : t.fortifiedTo ? icon('fortify', 'tr') : t.cutOff ? icon('cut-off', 'tr') : '';
    const b = bounty[t.tile];
    const bl = b ? `<span class="bl">+${b.amount}${icon(b.type === 'gold' ? 'gold' : 'grain')}</span>` : '';
    const dot = legal.has(t.tile) && ui.option?.tile !== t.tile ? '<span class="dot"></span>' : '';
    return `<button type="button" role="gridcell" class="${cls}" style="${style.join(';')}" data-t="${t.tile}" data-i="${i}" tabindex="${i === focusTile ? 0 : -1}" aria-label="${esc(tileName(v, t))}">${g ? icon(g, 'g') : ''}${own}${tr}${bl}${dot}</button>`;
  }).join('');
  $('#board').innerHTML = html;
  void byLabel;
  if (!$('.cols').childElementCount) {
    $('.cols').innerHTML = [...COL].map((c) => `<span>${c}</span>`).join('');
    $('.rows').innerHTML = Array.from({ length: n }, (_, i) => `<span>${i + 1}</span>`).join('');
  }
}

function tileDefence(v, t) {
  if (t.owner === 'the lord') return t.tile === v.throne.tile ? v.lord?.throneDefence : v.lord?.tileDefence;
  if (!t.owner) return 0;
  const d = game.config.terrainDefence[t.terrain] ?? 1;
  return d + (t.fortifiedTo ? game.config.fortifyBonus : 0);
}
function tileName(v, t) {
  const royal = t.terrain === 'mine' && game.board.royal[COL.indexOf(t.tile[0]) + (Number(t.tile.slice(1)) - 1) * 9];
  const kind = royal ? 'Royal Mine' : t.terrain === 'plain' ? 'plains' : t.terrain;
  const parts = [t.tile, kind];
  if (t.terrain !== 'river') parts.push(t.owner ? `held by ${t.owner === v.you.name ? 'you' : t.owner}` : 'neutral');
  if (t.owner && t.terrain !== 'castle') parts.push(`defends at ${tileDefence(v, t)}`);
  if (t.fortifiedTo) parts.push(`fortified to round ${t.fortifiedTo}`);
  if (v.lord?.target === t.tile) parts.push('the foreign lord attacks here');
  return parts.join(', ');
}

function renderTileCard(v) {
  const lab = ui.hover ?? ui.option?.tile ?? ui.tile;
  const t = lab && v.board.tiles.find((x) => x.tile === lab);
  if (!t) { $('#tilecard').innerHTML = '<b>Hover or tap a tile to see what it is.</b>Your land has your colour, border and shape. Dots show where your chosen action can go.'; return; }
  const royal = t.terrain === 'mine' && game.board.royal[COL.indexOf(t.tile[0]) + (Number(t.tile.slice(1)) - 1) * 9];
  const lines = [YIELD[t.terrain] ?? ''];
  if (royal) lines.push('A Royal Mine: one of the four tiles that touch the Throne.');
  if (t.terrain !== 'river' && t.terrain !== 'castle') lines.push(t.owner ? `Defends at ${tileDefence(v, t)}.` : 'Neutral: defends at 0. Claiming costs 1 Grain.');
  const b = v.board.bounties.find((x) => x.tile === t.tile);
  if (b) lines.push(`Bounty: +${b.amount} ${b.type === 'gold' ? 'Gold' : 'Grain'} a round to the owner until round ${b.until}.`);
  if (t.cutOff) lines.push('Cut off from its castle: pays nothing and turns neutral if still cut off next round.');
  if (v.lord?.target === t.tile) lines.push(`The foreign lord attacks here at ${v.lord.attack} this round.`);
  const here = ui.type ? optsOf(v, ui.type).filter((o) => o.tile === t.tile) : [];
  if (here.length === 1) lines.push(nice(here[0].text));
  const owner = t.owner ? ` · ${t.owner === v.you.name ? 'yours' : `held by ${t.owner}`}` : '';
  $('#tilecard').innerHTML = `<b>${esc(t.tile)} · ${esc(royal ? 'Royal Mine' : cap(t.terrain === 'plain' ? 'plains' : t.terrain))}${esc(owner)}</b>${lines.filter(Boolean).map(esc).join(' ')}`;
}

function renderYou(v) {
  const y = v.you, inc = y.income;
  const after = (have, plus, minus, c) => Math.min(c, have + plus - minus);
  const gLost = Math.max(0, y.grain + inc.grain - y.upkeep - y.caps.grain);
  const rows = [
    ['grain', 'Grain', `${y.grain}<small> / ${y.caps.grain}</small>`, `+${inc.grain} income, −${y.upkeep} upkeep at round end${gLost ? `. ${gLost} lost over the cap` : ''}`, gLost > 0 || y.grain + inc.grain < y.upkeep],
  ];
  if (y.gold != null) {
    const lost = Math.max(0, y.gold + inc.gold - y.caps.gold);
    rows.push(['gold', 'Gold', `${y.gold}<small> / ${y.caps.gold}</small>`, `+${inc.gold} income${lost ? `, makes ${y.gold + inc.gold}: ${lost} lost over the cap` : ''}`, lost > 0]);
  }
  rows.push(['prestige', 'Prestige', `${y.prestige}`, `Scored at rounds 8, 16 and 24: 1 per 2 tiles, +1 per village`, false]);
  rows.push(['upkeep', 'Upkeep', `${y.upkeep}`, y.grain + inc.grain < y.upkeep ? 'Short: you will lose your farthest tile' : 'Grain: half your land, rounded down', y.grain + inc.grain < y.upkeep]);
  void after;
  $('#you').innerHTML = rows.map(([ic, l, val, note, w]) => `<div class="r">${icon(ic)}<span class="l">${l}</span><span class="v">${val}</span><span class="n${w ? ' w' : ''}">${esc(note)}</span></div>`).join('')
    + (y.mercenaries ? `<div class="r">${icon('mercenary')}<span class="l">Mercs</span><span class="v">1</span><span class="n">Adds 2 to one claim</span></div>` : '')
    + (y.revolt ? `<div class="r">${icon('warning')}<span class="l">Revolt</span><span class="v">${esc(y.revolt)}</span><span class="n w">Turns neutral at round end unless you fortify it</span></div>` : '')
    + (y.bandits ? `<div class="r">${icon('warning')}<span class="l">Bandits</span><span class="v">3</span><span class="n w">Gold taken at round end unless you are on guard (Fortify)</span></div>` : '');
}

function renderOffers(v) {
  const el = $('#offers');
  if (!v.offersToYou.length) { el.innerHTML = '<span class="empty">No offers to answer this round.</span>'; return; }
  el.innerHTML = '<div class="head"><h2>Offers to you</h2><span class="note">Answering is free</span></div>' + v.offersToYou.map((o) => {
    const id = Number(o.id.slice(1));
    return `<div class="o">${tok(o.from)}<p>${esc(o.from)} offers you a ${esc(o.type)}<span>${o.type === 'non-aggression' ? `Partners can support each other anywhere. ${game.config.napLength === 'era' ? 'Lasts until the era ends.' : `Lasts ${game.config.napLength} rounds.`}` : o.type === 'royal wedding' ? 'You both gain 1 Prestige and become non-aggression partners.' : o.type === 'truce' ? 'Lasts 3 rounds.' : `${o.claimant} claims ${o.tile ?? ''}`}</span></p>
      <span class="bt"><button class="btn" data-dec="${id}" aria-pressed="${ui.decline.has(id)}">Decline</button><button class="btn" data-acc="${id}" aria-pressed="${ui.accept.has(id)}">Accept</button></span></div>`;
  }).join('');
}

function renderActs(v) {
  const cfg = game.config;
  const shown = ACTS.filter(([t]) => (t !== 'court' || cfg.courtEnabled) && (t !== 'scheme' || cfg.schemesEnabled));
  $('#acts').style.gridTemplateColumns = `repeat(${shown.length > 6 ? 4 : 3}, minmax(0, 1fr))`;
  const costOf = (t, os) => {
    if (!os.length) return t === 'raid' ? 'No one' : t === 'court' ? 'No village' : t === 'claim' ? 'Need Grain' : t === 'fortify' ? 'Need Grain' : 'Not now';
    const gs = os.map((o) => o.cost.grain), au = os.map((o) => o.cost.gold ?? 0);
    const r = (a, unit) => { const lo = Math.min(...a), hi = Math.max(...a); return hi ? `${lo === hi ? hi : `${lo}–${hi}`} ${unit}` : ''; };
    return [r(gs, 'Grain'), r(au, 'Gold')].filter(Boolean).join(', ') || 'Free';
  };
  const off = v.status === 'over' || v.you.waylaid;
  $('#acts').innerHTML = shown.map(([t, name, ic]) => {
    const os = optsOf(v, t), dis = off || !os.length;
    return `<button class="act" data-act="${t}" aria-pressed="${ui.type === t}" ${dis ? 'disabled' : ''}>${icon(ic)}<b>${name}</b><span>${v.you.waylaid ? 'Waylaid' : costOf(t, os)}</span></button>`;
  }).join('');
}

function nice(text) {
  return cap(text.split(' | ')[0].replace(/^([A-Z]+)\b/, (m) => m[0] + m.slice(1).toLowerCase()).replace(/\bthe lord\b/, 'the lord'));
}
const price = (c) => [c.grain ? `${c.grain} Grain` : '', c.gold ? `${c.gold} Gold` : ''].filter(Boolean).join(', ') || 'Free';

function renderOpts(v) {
  const el = $('#opts');
  if (!ui.type) { el.innerHTML = v.status === 'over' ? '' : '<p class="hint">Pick an action. Dots on the map show where it can go.</p>'; return; }
  let os = optsOf(v, ui.type);
  const tiles = os.some((o) => o.tile);
  if (ui.tile) os = os.filter((o) => o.tile === ui.tile);
  const lead = tiles && !ui.tile ? `<p class="hint">Pick a tile on the map, or choose from the list.</p>` : ui.tile ? `<p class="hint">On ${esc(ui.tile)}. <button class="btn" data-clear style="min-height:30px">Show all</button></p>` : '';
  const sorted = [...os].sort((a, b) => (a.outcome === 'takes it' ? 0 : 1) - (b.outcome === 'takes it' ? 0 : 1) || (b.threatened ? 1 : 0) - (a.threatened ? 1 : 0));
  el.innerHTML = lead + sorted.map((o) => `<button class="opt" data-opt="${o.id}" aria-pressed="${ui.option?.id === o.id}"><span>${esc(nice(o.text))}${o.breaksPact ? `<span class="w">${icon('warning', 'i s')}This breaks your pact. Everyone will see it.</span>` : ''}</span><span class="c">${price(o.cost)}</span></button>`).join('');
}

function renderSignal(v) {
  const others = v.kings.filter((k) => !k.you).map((k) => k.name);
  const pactTypes = game.config.pactTypes.filter((p) => p !== 'JOINT_CLAIM');
  const tabs = [['none', 'None'], ['stance', 'Stance'], ...(pactTypes.length ? [['pact', 'Pact offer']] : []), ...(v.you.wedding ? [['wedding', 'Royal wedding']] : [])];
  const seg = (attr, items, cur) => `<div class="seg">${items.map(([k, l]) => `<button type="button" data-${attr}="${k}" aria-pressed="${cur === k}">${esc(l)}</button>`).join('')}</div>`;
  let body = '';
  if (ui.sig === 'stance') {
    const k = v.kings.find((x) => x.name === ui.king);
    body = `<div class="row"><span class="lab">Toward</span>${seg('king', others.map((n) => [n, n]), ui.king)}</div>
      <div class="row"><span class="lab">Stance</span>${seg('stance', [['ally', 'Ally'], ['neutral', 'Neutral'], ['hostile', 'Hostile']], ui.stance)}</div>
      ${k ? `<span class="why">Now: ${k.yoursToThem}.${ui.stance === 'hostile' && k.pacts.includes(v.you.name) ? ' Hostile toward a partner ends your pact after next round, with no betrayal mark.' : ''}</span>` : ''}`;
  } else if (ui.sig === 'pact') {
    const names = { TRUCE: 'Truce · 3 rounds', NON_AGGRESSION: `Non-aggression · ${game.config.napLength === 'era' ? 'until the era ends' : `${game.config.napLength} rounds`}` };
    body = `<div class="row"><span class="lab">To</span>${seg('king', others.map((n) => [n, n]), ui.king)}</div>
      <div class="row"><span class="lab">Pact</span>${seg('pact', pactTypes.map((p) => [p, names[p] ?? p]), ui.pact)}</div>
      <span class="why">They can accept next round. A non-aggression partner can support you from anywhere; attacking a partner breaks the pact in public.</span>`;
  } else if (ui.sig === 'wedding') {
    body = `<div class="row"><span class="lab">Name</span>${seg('wed', others.map((n) => [n, n]), ui.wedding)}</div><span class="why">If they accept next round, you both gain 1 Prestige and become non-aggression partners.</span>`;
  }
  $('#signal').innerHTML = seg('sig', tabs, ui.sig) + body;
}

function draftAction(v) {
  const a = ui.option ? { ...ui.option.action } : { act: 'wait' };
  const idx = (n) => NAMES.indexOf(n);
  if (ui.sig === 'stance' && ui.king) a.signal = { type: 'stance', king: idx(ui.king), stance: ui.stance };
  if (ui.sig === 'pact' && ui.king && ui.pact) a.signal = { type: 'pact', king: idx(ui.king), pact: ui.pact };
  if (ui.sig === 'wedding' && ui.wedding) a.wedding = idx(ui.wedding);
  if (ui.accept.size) a.accept = [...ui.accept];
  void v;
  return a;
}
function summary(v) {
  const parts = [ui.option ? nice(ui.option.text) : v.you.waylaid ? 'Waylaid: no action' : 'Wait (no action chosen)'];
  if (ui.sig === 'stance' && ui.king) parts.push(`${cap(ui.stance)} toward ${ui.king}`);
  if (ui.sig === 'pact' && ui.king && ui.pact) parts.push(`Offer ${ui.pact === 'TRUCE' ? 'a truce' : 'non-aggression'} to ${ui.king}`);
  if (ui.sig === 'wedding' && ui.wedding) parts.push(`Wedding offer to ${ui.wedding}`);
  if (ui.accept.size) parts.push(`Accept ${ui.accept.size} offer${ui.accept.size > 1 ? 's' : ''}`);
  return parts;
}
function renderLock(v) {
  if (v.status === 'over') { $('#lock').innerHTML = `<p>The match is over.<span>Start a new one when you're ready.</span></p><button class="btn pri" id="results">See results</button>`; return; }
  const s = summary(v);
  $('#lock').innerHTML = `<p>${esc(s.join(' · '))}<span>Everyone's moves are shown together when you end the round.</span></p><button class="btn pri" id="endround">${icon('lock')}End round ${v.round}</button>`;
}

// ---------- play ----------
function endRound() {
  const v = game.view();
  const before = new Map(v.board.tiles.map((t) => [t.tile, t.owner]));
  game.play(draftAction(v));
  const nv = game.view();
  changed = new Set(nv.board.tiles.filter((t) => before.get(t.tile) !== t.owner).map((t) => t.tile));
  rounds.push({ round: v.round, lines: nv.lastRound });
  ui = { ...fresh(), sig: 'none' };
  render();
  if (game.over) showEnd();
}
function showEnd() {
  const r = game.result();
  const me = r.rows.find((x) => x.you);
  const BOT = { expander: 'Expander', raider: 'Raider', diplomat: 'Diplomat', betrayer: 'Betrayer', throneRusher: 'Throne rusher' };
  $('#endtitle').textContent = r.lordWon ? 'The foreign lord won' : me.place === 1 ? 'You won' : `You placed ${['', 'first', 'second', 'third', 'fourth'][me.place]}`;
  const how = r.reason === 'coronation' || r.reason === 'sudden' ? 'by coronation' : r.lordWon ? '' : 'on Prestige';
  $('#endline').textContent = `${r.winner ? `${cap(r.winner)} won ${how}`.trim() : 'No winner'} after round ${r.round}.${r.lordWon ? ' Every king’s rank bonus is halved.' : ''}`;
  $('#endrows').innerHTML = r.rows.map((x) => `<tr class="${x.you ? 'me' : ''}"><td>${x.place}</td><td>${tok(x.name)} ${esc(x.name)}${x.you ? ' (you)' : ''}</td><td>${x.prestige}</td><td>${x.you ? 'You' : esc(BOT[x.bot] ?? x.bot)}</td></tr>`).join('');
  $('#end').showModal();
}

// ---------- events ----------
document.addEventListener('click', (e) => {
  const el = /** @type {HTMLElement} */ (e.target).closest('button');
  if (!el || !game) {
    if (el?.dataset.close != null) el.closest('dialog')?.close();
    return;
  }
  const v = game.view(), d = el.dataset;
  if (d.close != null) { el.closest('dialog')?.close(); return; }
  if (el.id === 'endround') { endRound(); return; }
  if (el.id === 'results') { showEnd(); return; }
  if (d.act) {
    const os = optsOf(v, d.act);
    ui.type = ui.type === d.act ? null : d.act; ui.tile = null;
    ui.option = ui.type && os.length === 1 ? os[0] : ui.option?.type === ui.type ? ui.option : null;
  } else if (d.opt) { ui.option = v.options.find((o) => o.id === d.opt) ?? null; }
  else if (d.clear != null) { ui.tile = null; }
  else if (d.t) {
    focusTile = Number(d.i);
    const legal = legalTiles(v);
    if (legal.has(d.t)) {
      const here = optsOf(v, ui.type).filter((o) => o.tile === d.t);
      ui.tile = d.t;
      if (here.length === 1) ui.option = here[0];
      else if (!here.some((o) => o.id === ui.option?.id)) ui.option = null;
    } else { ui.hover = d.t; }
  } else if (d.acc) { const id = Number(d.acc); ui.decline.delete(id); ui.accept.has(id) ? ui.accept.delete(id) : ui.accept.add(id); }
  else if (d.dec) { const id = Number(d.dec); ui.accept.delete(id); ui.decline.has(id) ? ui.decline.delete(id) : ui.decline.add(id); }
  else if (d.sig) { ui.sig = d.sig; ui.king = null; ui.pact = game.config.pactTypes.includes('NON_AGGRESSION') ? 'NON_AGGRESSION' : game.config.pactTypes[0]; }
  else if (d.king) ui.king = d.king;
  else if (d.stance) ui.stance = d.stance;
  else if (d.pact) ui.pact = d.pact;
  else if (d.wed) ui.wedding = d.wed;
  else return;
  render();
  if (d.t) document.querySelector(`[data-i="${focusTile}"]`)?.focus();
});
$('#board').addEventListener('pointerover', (e) => {
  const t = /** @type {HTMLElement} */ (e.target).closest('.tile');
  if (!t || !game || ui.hover === t.dataset.t) return;
  ui.hover = t.dataset.t; renderTileCard(game.view());
});
$('#board').addEventListener('pointerleave', () => { if (!game) return; ui.hover = null; renderTileCard(game.view()); });
$('#board').addEventListener('focusin', (e) => {
  const t = /** @type {HTMLElement} */ (e.target).closest('.tile');
  if (t && game) { ui.hover = t.dataset.t; renderTileCard(game.view()); }
});
$('#board').addEventListener('keydown', (e) => {
  const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[e.key];
  if (e.key === 'Escape') { ui.tile = null; ui.option = null; render(); return; }
  if (mv == null) return;
  e.preventDefault();
  const next = focusTile + mv;
  if (next < 0 || next > 80 || (Math.abs(mv) === 1 && Math.floor(next / 9) !== Math.floor(focusTile / 9))) return;
  document.querySelector(`[data-i="${focusTile}"]`)?.setAttribute('tabindex', '-1');
  focusTile = next;
  const t = /** @type {HTMLElement} */ (document.querySelector(`[data-i="${next}"]`));
  t?.setAttribute('tabindex', '0'); t?.focus();
});
$('#rulesbtn').addEventListener('click', () => {
  const txt = game ? game.rules : '';
  $('#rulestext').innerHTML = txt.split('\n').filter(Boolean).slice(1).map((p) => {
    const m = p.match(/^([^.]{2,40})\. (.*)$/);
    return m ? `<p><b>${esc(m[1])}.</b> ${esc(m[2])}</p>` : `<p>${esc(p)}</p>`;
  }).join('');
  $('#rules').showModal();
});
$('#logbtn').addEventListener('click', () => {
  $('#logtext').innerHTML = rounds.length ? [...rounds].reverse().map((r) => `<h3>Round ${r.round}</h3><ul>${r.lines.map((l) => `<li>${esc(cap(l))}</li>`).join('')}</ul>`).join('') : '<p class="empty">No rounds played yet.</p>';
  $('#log').showModal();
});
$('#newbtn').addEventListener('click', openStart);
$('#start').addEventListener('cancel', (e) => { if (!game) e.preventDefault(); });
$('#again').addEventListener('click', () => { $('#end').close(); openStart(); });

$('#key').innerHTML = [['castle', 'Castle'], ['farm', 'Farm'], ['mine', 'Mine'], ['royal-mine', 'Royal mine'], ['village', 'Village'], ['forest', 'Forest'], ['bridge', 'Bridge'], ['river', 'River'], ['throne', 'Throne'], ['fortify', 'Fortified'], ['bounty', 'Bounty'], ['lord', 'Foreign lord'], ['target', 'Lord attacks here']]
  .map(([i, l]) => `<li>${icon(i)}${l}</li>`).join('') + '<li>Plains: blank</li>';

openStart();
