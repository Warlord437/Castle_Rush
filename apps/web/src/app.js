// Frontier Outpost web client: renders the view model from game.js and turns clicks into one engine action a round.
import { LocalGame, RULESETS, NAMES, TRAIN_ROUNDS, TRAIN_UNLOCK } from './game.js';
import { makeCollector, browserSend } from './collect.js';
import { OnlineClient, OnlineGame, serverFrom, tableFrom } from './online.js';
import { revealCards, marchFrom, clashTiles, cardText, outcomeText } from './reveal.js';

// Where finished matches are sent when the player agrees. The build fills this in from FO_COLLECT_URL; empty means
// the page sends nothing anywhere.
const COLLECT_URL = /*FO_COLLECT_URL*/'';
// The public site, when this copy of the game is served somewhere else (the itch.io build). The header then links to
// the intro page there, and table invites point at the game there, since an embedded page's own address is not one
// a friend can open. Empty means this page is the site's own copy.
const HOME = /*FO_HOME*/'';

const $ = (s) => document.querySelector(s);
/** Open a dialog unless it is already open (showModal on an open dialog throws). */
const openDlg = (sel) => { const d = $(sel); if (d && !d.open) d.showModal(); };
function showError(msg) {
  const el = document.getElementById('errbar');
  if (!el) return;
  el.hidden = false;
  el.textContent = `Something went wrong: ${msg}. Start a new game or reload the page. If it keeps happening, tell Claude what you clicked.`;
}
window.addEventListener('error', (e) => showError(e.message || 'unknown error'));
window.addEventListener('unhandledrejection', (e) => showError(String(e.reason?.message ?? e.reason)));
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

// ---------- mode helpers ----------
const quick = () => game?.ruleset === 'quick';
/** The rounds after which Prestige is scored, from the config. */
const andList = (a) => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : String(a[0] ?? '');
const scoreRounds = () => { const c = game?.config; return c ? [c.eraStarts[1] - 1, c.eraStarts[2] - 1, c.rounds] : [8, 16, 24]; };
const allowed = (t) => !game?.config.allowedActs || game.config.allowedActs.includes(t);

// ---------- training ----------
// Training is the first era of a Quick match with the moves handed out one at a time: Claim, then Harvest, then
// Fortify. It only narrows what the page offers you; the engine, the rules and the house bots are Quick's.
/** @type {{ len: number, done: boolean, shown: boolean }|null} */
let training = null;
const inTraining = () => !!training && !training.done;
const unlocked = (r) => TRAIN_UNLOCK[Math.min(r, TRAIN_UNLOCK.length) - 1];
const TRAINED = ['claim', 'harvest', 'fortify'];
/** The view model for your seat; in training, only the moves unlocked so far are offered. */
function view() {
  const v = game.view();
  if (inTraining() && v.status !== 'over') { const ok = unlocked(v.round); v.options = v.options.filter((o) => ok.includes(o.type) || !TRAINED.includes(o.type)); }
  return v;
}

// ---------- plain-language help ----------
const fortPrice = () => `1 ${game?.config.fortifyInGrain ? 'Grain' : 'Gold'}`;
/** What each action does, in one or two sentences. */
function actHelp(t) {
  if (quick()) {
    const q = {
      claim: 'Take a tile next to your land. It costs 1 Grain if nobody owns it and 2 Grain if another king does, and you pay even if you fail. Your attack is 2; you take the tile if that is higher than its defence.',
      fortify: 'Costs 1 Grain. One of your tiles defends at 2 more this round and next.',
      harvest: 'Free. Your linked tiles pay twice at the end of this round. Good when you are short of Grain.',
      wait: 'Do nothing this round. You still collect income and pay upkeep.',
    }[t];
    if (q) return q;
  }
  return {
    claim: 'Take a tile next to your land. It costs 1 Grain if nobody owns it, 2 Grain if another king does, and nothing if the foreign lord does, and you pay even if you fail. You take it if your attack (2, plus 1 for each king supporting you) is higher than its defence.',
    fortify: `Costs ${fortPrice()}. One of your tiles defends at 2 more this round and next, and you are on guard, so raids on you fail this round.`,
    support: 'Free. Add 1 to another king\'s attack or defence on one tile. You need land touching that tile, or a non-aggression pact with that king.',
    harvest: 'Free. Your linked tiles pay twice at the end of this round. Good when you are short of Grain.',
    raid: 'Free. Take up to 2 Grain and 1 Gold from a king whose land touches yours. If that king fortified this round you get nothing and hand over 1 Grain. You cannot raid the same king two rounds running. A raid that takes something counts as a fight.',
    court: 'Bid 3 to 8 Gold for a neutral village next to your land. The highest single bid wins and pays; losers pay nothing.',
    scheme: 'Pay Gold to sabotage an enemy tile (defence down 1), stir up a village, or waylay a king so their next action is lost. Schemes can be exposed.',
    wait: 'Do nothing this round. You still collect income and pay upkeep.',
  }[t] ?? '';
}

const TERRAIN_ROWS = [
  ['castle', 'Castle', '1 Grain + 1 Gold', 'Can never be taken', 'Where you start. Your land must link back to it to pay.'],
  ['farm', 'Farm', '1 Grain', '1', 'Your main food.'],
  ['mine', 'Mine', '1 Gold', '1', ''],
  ['royal-mine', 'Royal mine', '1 Gold', '1', 'E4, F5, E6, D5. The only way onto the Throne.'],
  ['village', 'Village', '1 Grain + 1 Gold', '2', 'Also worth 1 extra Prestige at each scoring.'],
  ['forest', 'Forest', 'Nothing', '2', 'Hard to take, good as a wall.'],
  ['plains', 'Plains (blank tile)', 'Nothing', '1', 'Cheap ground to link your land.'],
  ['bridge', 'Bridge', 'Nothing', '1', 'The only way across the river.'],
  ['river', 'River', '', '', 'Cannot be owned or crossed.'],
  ['throne', 'Throne', '1 Gold', '0', 'E5. Closed in rounds 1 to 8. From round 9, 2 Prestige a round to whoever holds it.'],
];

function quickPages() {
  const c = game.config, [s1, s2] = scoreRounds();
  const rows = TERRAIN_ROWS.filter(([ic]) => ic !== 'mine').map(([ic, name, pays, def, note]) => {
    if (ic === 'village') return [ic, name, '1 Grain', def, 'Worth 1 extra Prestige when land is scored.'];
    if (ic === 'throne') return [ic, name, 'Nothing', '0', `E5. Closed in rounds 1 to ${c.thronePrestigeFrom - 1}. From round ${c.thronePrestigeFrom}, ${c.thronePrestigePerRound} Prestige a round to whoever holds it.`];
    if (ic === 'royal-mine') return [ic, 'Royal mine', 'Nothing', def, 'One of the four tiles that touch the Throne.'];
    return [ic, name, pays.replace(' + 1 Gold', '').replace('1 Gold', 'Nothing'), def, note];
  });
  const row = ([ic, name, pays, def, note]) => `<tr><td>${icon(ic)}</td><td><b>${name}</b>${note ? `<span>${note}</span>` : ''}</td><td>${pays}</td><td>${def}</td></tr>`;
  return [
    ['The goal', `<p class="big">Quick mode: four kings, ${c.rounds} rounds, one resource and three moves. You rule one king; three computer kings rule the rest.</p>
      <ul class="iconrows">
        <li>${icon('prestige')}<div><b>Most Prestige wins</b><span>Your land is scored after rounds ${s1}, ${s2} and ${c.rounds}: 1 Prestige for every 2 tiles, plus 1 per village. Round ${c.rounds} counts double.</span></div></li>
        <li>${icon('throne')}<div><b>The Throne</b><span>From round ${c.thronePrestigeFrom}, whoever holds E5 at the end of a round gets ${c.thronePrestigePerRound} Prestige.</span></div></li>
      </ul>
      <p>Your king is marked <b>(you)</b> in the Kings list, and your colour is on every tile you own.</p>`],
    ['The map', `<p>The board is 9 by 9. Tiles touch only up, down, left and right. You start with your castle, 2 farms and 4 Grain.</p>
      <table class="terrain"><thead><tr><th></th><th>Tile</th><th>Pays each round</th><th>Defends at</th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table>`],
    ['Grain', `<ul class="iconrows">
        <li>${icon('grain')}<div><b>Grain is everything</b><span>It pays for claims and fortifying. Your castle, farms and villages each pay 1 a round. You can hold at most ${c.capGrain}.</span></div></li>
        <li>${icon('upkeep')}<div><b>Upkeep</b><span>At the end of each round you pay Grain equal to half your tiles (not counting the castle), rounded down. From round ${c.eraStarts[2]} it is two thirds.</span></div></li>
        <li>${icon('cut-off')}<div><b>Stay linked</b><span>A tile pays only if it links to your castle through your own tiles.</span></div></li>
      </ul>`],
    ['Your three moves', `<ul class="iconrows">${['claim', 'fortify', 'harvest'].map((t) => `<li>${icon(t)}<div><b>${cap(t)}</b><span>${esc(actHelp(t))}</span></div></li>`).join('')}</ul>
      <p>Each round, tap a tile to see what you can do there, pick one move, and press <b>End round</b>. All four kings move at the same time.</p>`],
    ['Who wins a fight', `<ul class="iconrows">
        <li>${icon('claim')}<div><b>Attack against defence</b><span>A claim attacks at 2. An owned tile defends at 1 (2 for forests and villages), plus 2 if fortified. Higher attack takes the tile. Otherwise it holds, and the attacker still pays.</span></div></li>
        <li>${icon('warning')}<div><b>Two kings, one tile</b><span>If two kings claim the same tile, nobody gets it.</span></div></li>
        <li>${icon('fortify')}<div><b>From round ${c.eraStarts[2]}</b><span>An attack equal to the defence also takes the tile.</span></div></li>
      </ul>
      <p class="big">That's all of it. Keep the guide on for your first match and it will suggest a move each round.</p>`],
  ];
}

function helpPages() {
  if (quick()) return quickPages();
  const c = game?.config;
  const simple = !c || !c.courtEnabled;
  const nap = c ? (c.napLength === 'era' ? 'until the end of the era' : `${c.napLength} rounds`) : '4 rounds';
  const row = ([ic, name, pays, def, note]) => `<tr><td>${icon(ic)}</td><td><b>${name}</b>${note ? `<span>${note}</span>` : ''}</td><td>${pays}</td><td>${def}</td></tr>`;
  const actList = ['claim', 'fortify', 'support', 'harvest', 'raid', ...(simple ? [] : ['court', 'scheme']), 'wait']
    .map((t) => `<li>${icon(t)}<div><b>${cap(t)}</b><span>${esc(actHelp(t))}</span></div></li>`).join('');
  return [
    ['The goal', `<p class="big">You are one of four kings sharing a small kingdom for 24 rounds. The other three are computer kings, each with its own style. You find out who played how at the end.</p>
      <ul class="iconrows">
        <li>${icon('prestige')}<div><b>Most Prestige wins</b><span>Prestige comes from owning land at rounds 8, 16 and 24, from villages, and from holding the Throne.</span></div></li>
        <li>${icon('crown')}<div><b>Or be crowned</b><span>Hold the Throne at the end of 3 rounds in a row from round 17 and you win on the spot.</span></div></li>
        <li>${icon('lord')}<div><b>Watch the foreign lord</b><span>If no king fights anyone by the end of round 12, a foreign lord invades. If the lord holds the Throne at the end, everyone does worse.</span></div></li>
      </ul>
      <p>Your king is marked <b>(you)</b> in the Kings list on the left, and your colour is on every tile you own.</p>`],
    ['The map', `<p>The board is 9 by 9. Tiles touch only up, down, left and right. You start with your castle and 2 farms. Each tile shows its terrain icon; a tile you own is tinted in your colour with your mark.</p>
      <table class="terrain"><thead><tr><th></th><th>Tile</th><th>Pays each round</th><th>Defends at</th></tr></thead><tbody>${TERRAIN_ROWS.map(row).join('')}</tbody></table>
      <p class="fine">Hover or tap any tile to see what it is, who owns it and how strongly it defends.</p>`],
    ['Grain and Gold', `<ul class="iconrows">
        <li>${icon('grain')}<div><b>Grain</b><span>Pays for claims${c?.fortifyInGrain ? ' and fortifying' : ''} and for upkeep. You can hold at most 12.</span></div></li>
        <li>${icon('gold')}<div><b>Gold</b><span>${c?.fortifyInGrain ? 'Raiders and bandits take it, and some cards cost it.' : 'Pays for fortifying, Court and Scheme.'} You can hold at most 8.</span></div></li>
        <li>${icon('upkeep')}<div><b>Upkeep</b><span>At the end of each round you pay Grain equal to half your tiles (not counting the castle), rounded down. From round 17 it is two thirds. If you cannot pay, your farthest tile is lost.</span></div></li>
        <li>${icon('cut-off')}<div><b>Stay linked</b><span>A tile pays only if it links to your castle through your own tiles. A tile cut off for a second round turns neutral.</span></div></li>
      </ul>
      <p>Your panel on the right shows what you have, what comes in and what goes out at the end of this round. A yellow line is a warning.</p>`],
    ['A round', `<ol class="steps">
        <li><b>Tap a tile</b> on the map. Right under the map you see every move you can make there, with its price. Tap one to choose it.</li>
        <li><b>Or start from an action</b> in the Action panel, like Harvest or Raid, which need no tile. Not sure? Press <b>Suggest a move</b>.</li>
        <li><b>Add a signal if you like</b>: set a stance toward a king, or offer a pact. Answer any offers made to you.</li>
        <li><b>Press End round</b>. All four kings move at the same time. You then see what everyone did and how your Grain, Gold, Prestige and land changed.</li>
      </ol>
      <p>Tiles that changed hands flash on the map. The Log button lists every round so far.</p>`],
    ['Actions', `<ul class="iconrows">${actList}</ul>`],
    ['Fights and pacts', `<ul class="iconrows">
        <li>${icon('claim')}<div><b>How a claim is decided</b><span>Attack is 2, plus 1 for each supporter. Defence is the tile's number from the map page, plus 2 if fortified, plus 1 for each supporter. Higher attack takes it. If two kings claim the same tile with equal attack, nobody gets it. From round 17, an attack equal to the defence also wins.</span></div></li>
        <li>${icon('pact')}<div><b>Non-aggression pact</b><span>Offer one as your signal. The other king can accept next round. It lasts ${nap}. Partners can support each other from anywhere. A pact that lasts 4 rounds is worth 1 Prestige at the next scoring.</span></div></li>
        <li>${icon('oath-broken')}<div><b>Betrayal</b><span>Claiming a partner's tile or raiding a partner breaks the pact at once, and every king sees it on your record.</span></div></li>
        <li>${icon('stance-hostile')}<div><b>Stances</b><span>Ally, Neutral or Hostile toward one king. It only tells them how you feel; it costs nothing.</span></div></li>
      </ul>`],
    ['Events and the foreign lord', `<ul class="iconrows">
        <li>${icon('card')}<div><b>Cards</b><span>At rounds 3, 9, 15 and 21 a card hits one king (a gift like Gold Strike, or trouble like Granary Fire). At rounds 6, 12 and 18 a card hits the whole kingdom. The banner at the top tells you.</span></div></li>
        <li>${icon('peace')}<div><b>Peace count</b><span>The chip at the top counts fights. A fight is a raid that took something, or taking a tile another king owned.</span></div></li>
        <li>${icon('lord')}<div><b>The invasion</b><span>With no fights by the end of round 12, the foreign lord lands in round 13 and takes the Throne and Royal Mines. Each round he attacks one tile next to his land; the dashed ring shows which. Everyone's income is halved while he holds land.</span></div></li>
        <li>${icon('prestige')}<div><b>Driving him out</b><span>Taking a tile from him is free and gives 2 Prestige (4 for the Throne).</span></div></li>
      </ul>
      <p class="big">That's everything you need. Press Done and play your first round. The Rules button has the full text, and Icons explains every symbol.</p>`],
  ];
}

const ICON_GROUPS = [
  ['Map', [['castle', 'Castle', 'Your start. Can never be taken.'], ['farm', 'Farm', 'Pays 1 Grain.'], ['mine', 'Mine', 'Pays 1 Gold.'], ['royal-mine', 'Royal mine', 'Pays 1 Gold. Leads to the Throne.'], ['village', 'Village', 'Pays 1 Grain and 1 Gold, defends at 2, +1 Prestige.'], ['forest', 'Forest', 'Pays nothing, defends at 2.'], ['plains', 'Plains', 'Shown as a blank tile. Pays nothing.'], ['bridge', 'Bridge', 'Crosses the river.'], ['river', 'River', 'Cannot be owned or crossed.'], ['throne', 'Throne', 'E5. 2 Prestige a round from round 9.']]],
  ['Kings', [['seat-oak', 'Oak', 'Blue circle.', '#56B4E9'], ['seat-yew', 'Yew', 'Orange triangle.', '#E69F00'], ['seat-spruce', 'Spruce', 'Green square.', '#009E73'], ['seat-rowan', 'Rowan', 'Pink diamond.', '#CC79A7'], ['lord', 'Foreign lord', 'Striped tiles are his land.']]],
  ['Marks on tiles', [['fortify', 'Fortified', 'Defends at 2 more until the round shown on the tile card.'], ['cut-off', 'Cut off', 'Not linked to its castle. Pays nothing; lost if still cut off next round.'], ['target', 'Under attack', 'The foreign lord attacks this tile this round.'], ['bounty', 'Bounty', 'Pays extra Gold each round to whoever owns it.']]],
  ['You', [['grain', 'Grain', 'Food. Pays for claims and upkeep.'], ['gold', 'Gold', 'Treasure. Max 8.'], ['prestige', 'Prestige', 'Victory points.'], ['upkeep', 'Upkeep', 'Grain you pay at round end.'], ['mercenary', 'Mercenaries', 'A card token that adds 2 to one claim.'], ['warning', 'Warning', 'Something will cost you at round end.']]],
  ['Actions', [['claim', 'Claim', 'Take a tile next to your land.'], ['fortify', 'Fortify', 'Defend a tile and guard against raids.'], ['support', 'Support', 'Help another king on one tile.'], ['harvest', 'Harvest', 'Double income this round.'], ['raid', 'Raid', 'Steal Grain and Gold from a neighbour.'], ['court', 'Court', 'Full rules only: bid Gold for a village.'], ['scheme', 'Scheme', 'Full rules only: sabotage or waylay.'], ['wait', 'Wait', 'Do nothing.']]],
  ['Signals and records', [['stance-ally', 'Ally', 'A friendly stance.'], ['stance-neutral', 'Neutral', 'No feeling either way.'], ['stance-hostile', 'Hostile', 'An unfriendly stance. Toward a partner, it ends the pact.'], ['pact', 'Pact', 'A non-aggression pact between two kings.'], ['oath-broken', 'Broken oath', 'This king betrayed a partner.'], ['reneged', 'Reneged', 'This king backed out of a joint claim.'], ['exposed', 'Exposed', 'This king was caught scheming.']]],
  ['Top bar', [['crown', 'Crown count', 'Rounds in a row the Throne has been held from round 17. Three wins the game.'], ['peace', 'Fights', 'Fights so far. None by round 12 brings the invasion.'], ['initiative', 'Initiative', 'Breaks ties on the Throne. Passes each round.'], ['card', 'Card', 'An event this round.'], ['comet', 'Comet', 'Attackers win ties.'], ['flood', 'Flood', 'Bridges closed.']]],
];
function renderIcons() {
  $('#iconlist').innerHTML = ICON_GROUPS.map(([g, items]) => `<section><h3>${g}</h3><ul>${items.map(([i, n, d, col]) => `<li><span class="ib"${col ? ` style="color:${col}"` : ''}>${icon(i)}</span><div><b>${esc(n)}</b><span>${esc(d)}</span></div></li>`).join('')}</ul></section>`).join('');
}

let helpAt = 0;
function renderHelp() {
  const pages = helpPages();
  helpAt = Math.max(0, Math.min(pages.length - 1, helpAt));
  const [title, body] = pages[helpAt];
  $('#helphead').textContent = `How to play · ${helpAt + 1} of ${pages.length}: ${title}`;
  $('#helpbody').innerHTML = body;
  $('#helpdots').innerHTML = pages.map((_, i) => `<i class="${i === helpAt ? 'on' : ''}"></i>`).join('');
  /** @type {HTMLButtonElement} */ ($('#helpprev')).disabled = helpAt === 0;
  $('#helpnext').textContent = helpAt === pages.length - 1 ? 'Done' : 'Next';
}
function openHelp(at = 0) { helpAt = at; renderHelp(); openDlg('#help'); }

let game = null;
let guided = true;
let ui = fresh();
let rounds = []; // [{ round, lines }] for the match log
let changed = new Set();
let gains = ''; // Quick: your last round in one line, shown on your reveal card and atop the Last round panel
let focusTile = 40;

function fresh() {
  return { type: null, tile: null, option: null, sig: 'none', king: null, stance: 'ally', pact: null, wedding: null, accept: new Set(), decline: new Set(), hover: null, picked: null, suggested: false };
}

// ---------- start ----------
// Served beside the intro page (as play.html on the site), the header links back to it; as a lone file it does not.
{
  const home = document.getElementById('homelink');
  if (home && HOME) { home.setAttribute('href', HOME); home.setAttribute('target', '_blank'); home.setAttribute('rel', 'noopener'); home.hidden = false; }
  else if (home && /\/play\.html$/.test(globalThis.location?.pathname ?? "")) home.hidden = false;
}
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const collector = makeCollector({ url: COLLECT_URL, store, send: typeof fetch === 'function' ? browserSend : null, now: () => Date.now(), rand: Math.random });
let share = false, shared = false;
/** Who's the AI picks for the current online match. @type {Record<string, 'person' | 'ai'>} */
let picks = {};
let guessing = false;
/** Send a finished match once, if the player agreed. */
function shareMatch() {
  if (game?.online || !collector.enabled || !share || shared || !game?.over) return;
  shared = true;
  collector.queue(game.record());
  const line = $('#sharestatus');
  if (line) { line.hidden = false; line.textContent = 'Sending this match to the study…'; }
  collector.flush().then(() => {
    if (line) line.textContent = collector.pending() ? 'This match is saved in this browser and will be sent the next time the page can reach the study.' : 'This match was sent to the study. Thank you.';
  }, () => {});
}

/** Training matches are practice, so they are never sent; the Share box hides while Training is picked. */
function shareShown(rs) {
  const train = rs === 'training';
  $('#sharewrap').hidden = !collector.enabled || train;
  $('#privacy').textContent = train || !collector.enabled
    ? `${train ? 'Training stays in this page.' : 'Everything runs in this page.'} Nothing you do is sent anywhere.`
    : 'The game runs in this page. If you tick Share, the finished match is sent to the study; otherwise nothing leaves this page.';
}
$('#rulesets').addEventListener('change', (e) => { const t = /** @type {HTMLInputElement} */ (e.target); if (t?.name === 'rs') shareShown(t.value); });
function openStart() {
  // New players (and anyone still on Quick who has not trained) start on Training.
  const saved = store.get('fo-ruleset') === 'training' ? 'quick' : store.get('fo-ruleset');
  const cur = !store.get('fo-training-done') && (!saved || saved === 'quick') ? 'training' : saved ?? 'quick';
  const choices = { training: { label: 'Training', note: `${TRAIN_ROUNDS} short rounds. One new move each round: Claim, then Harvest, then Fortify. Start here.` }, ...RULESETS };
  $('#rulesets').innerHTML = '<legend class="sub">Rules</legend>' + Object.entries(choices).map(([k, r]) =>
    `<label><input type="radio" name="rs" value="${k}" ${k === cur ? 'checked' : ''}><b>${esc(r.label)}</b><span>${esc(r.note)}</span></label>`).join('');
  /** @type {HTMLInputElement} */ ($('#guided')).checked = store.get('fo-guided') !== '0';
  shareShown(cur);
  /** @type {HTMLInputElement} */ ($('#share')).checked = collector.enabled && store.get('fo-share') === '1';
  const invited = tableFrom(globalThis.location?.search ?? '');
  // Online play sits behind its own link, so the start sheet is one choice and one button.
  showOnline(!!invited);
  if (invited && !game) { /** @type {HTMLInputElement} */ ($('#joincode')).value = invited; say('#onlinemsg', `You were invited to table ${invited}. Press Join.`); }
  openDlg('#start');
}
/** @param {boolean} on */
function showOnline(on) {
  /** @type {HTMLElement} */ ($('#onlinebox')).hidden = !on;
  /** @type {HTMLElement} */ ($('#toonline')).hidden = on;
}
/** First visit (nothing played yet, no invite): skip the start sheet and go straight into Training with the guide on. */
function firstVisit() {
  return !store.get('fo-ruleset') && !store.get('fo-training-done') && !tableFrom(globalThis.location?.search ?? '');
}
$('#startform').addEventListener('submit', (e) => {
  e.preventDefault();
  const rs = /** @type {HTMLInputElement} */ (document.querySelector('input[name=rs]:checked'))?.value ?? 'quick';
  guided = /** @type {HTMLInputElement} */ ($('#guided')).checked;
  store.set('fo-guided', guided ? '1' : '0');
  const train = rs === 'training';
  share = !train && collector.enabled && /** @type {HTMLInputElement} */ ($('#share')).checked;
  if (collector.enabled && !train) store.set('fo-share', share ? '1' : '0');
  store.set('fo-ruleset', train ? 'quick' : rs); // Training is Quick; once it is done, Quick is the default.
  $('#start').close();
  // Training teaches the moves itself, so it replaces the walkthrough and the first How to play.
  if (train) { store.set('fo-tour-done', '1'); store.set('fo-help-seen-quick', '1'); newGame('quick', true); return; }
  newGame(rs);
  // Quick has no walkthrough any more: Training teaches it. Someone who skips Training gets How to play once.
  if (!store.get(`fo-help-seen-${rs}`)) { store.set(`fo-help-seen-${rs}`, '1'); openHelp(0); }
});
/** A participant code from the study link (?code=…), if any. */
function participantCode() {
  try { return new URLSearchParams(/** @type {any} */ (globalThis).location?.search ?? '').get('code') ?? undefined; } catch { return undefined; }
}
let roundShownAt = 0;
function newGame(rs, train = false) {
  stopOnline();
  game = new LocalGame({ ruleset: rs, seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0, participantCode: participantCode(), training: train });
  training = train ? { len: TRAIN_ROUNDS, done: false, shown: false } : null;
  coachCache = null;
  roundShownAt = Date.now();
  ui = fresh(); rounds = []; changed = new Set(); gains = ''; shared = false; picks = {}; tour = null; tourShown = -1; $('#tour').hidden = true;
  const line = $('#sharestatus');
  if (line) line.hidden = true;
  render();
}

// ---------- online ----------
// A table on the game server: make one (you get a code) or join one by code, wait in the lobby until it starts,
// then play your seat. Rounds close when every seat has moved or the clock runs out; the server plays nobody's
// seat for them unless they miss three rounds in a row.
const SERVER = serverFrom(globalThis.location?.search ?? '');
const online = { client: /** @type {OnlineClient|null} */ (null), code: /** @type {string|null} */ (null), host: false, run: 0, sent: 0,
  move: /** @type {string[]} */ ([]), ticker: /** @type {any} */ (null), ruleset: 'quick' };
const say = (sel, text) => { const el = $(sel); if (el) { el.hidden = !text; el.textContent = text; } };
function clock(v) {
  if (!v.deadlineAt) return '';
  const s = Math.max(0, Math.round((Date.parse(v.deadlineAt) - Date.now()) / 1000));
  return ` (${s} s left)`;
}
function stopOnline() {
  online.run += 1;
  clearInterval(online.ticker); online.ticker = null;
  document.body.classList.remove('online');
}
function pickedRuleset() {
  const rs = /** @type {HTMLInputElement} */ (document.querySelector('input[name=rs]:checked'))?.value ?? 'quick';
  return rs === 'training' ? 'quick' : rs;
}
function inviteLink(code) {
  const loc = /** @type {any} */ (globalThis).location;
  const base = HOME ? `${HOME}play.html` : loc ? `${loc.origin}${loc.pathname}` : 'play.html';
  return `${base}?table=${code}${SERVER !== serverFrom('') ? `&server=${encodeURIComponent(SERVER)}` : ''}`;
}
const agentCommand = (code) => `npm run agent -- --brain "cmd:python3 apps/runner/examples/agent.py" --server ${SERVER} --table ${code}`;
const agentPrompt = (code) => `Join Frontier Outpost table ${code} on the game server ${SERVER}/mcp and play it to the end.`;
async function copyText(text, btn) {
  const was = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; } catch { say('#lobbymsg', text); btn.textContent = 'Select it below'; }
  setTimeout(() => { btn.textContent = was; }, 1600);
}
function showLobby(t) {
  online.code = t.code; online.host = !!t.you_are_host; online.ruleset = t.ruleset;
  $('#lobbycode').textContent = t.code;
  $('#lobbycount').textContent = `${t.joined} of 4 joined`;
  $('#lobbyhead').textContent = online.host ? 'Your table is ready' : 'You joined the table';
  $('#lobbyline').textContent = online.host
    ? 'Share the code. The match starts when four have joined, or press Start now and house bots take the empty seats.'
    : 'The match starts when four have joined or when the person who made the table starts it.';
  /** @type {HTMLButtonElement} */ ($('#starttable')).hidden = !online.host;
  say('#lobbymsg', '');
  openDlg('#lobby');
}
/** Keep our place at the table until it starts (each call waits up to 25 s on the server). */
async function waitTable(run) {
  while (run === online.run) {
    let t;
    try { t = await online.client.join(online.code, { share }); }
    catch (e) { if (run !== online.run) return; say('#lobbymsg', `${e.message} Trying again…`); await new Promise((ok) => setTimeout(ok, 3000)); continue; }
    if (run !== online.run) return;
    if (t.status === 'started') { $('#lobby').close(); await beginOnline(t.match_id, t.ruleset, run); return; }
    $('#lobbycount').textContent = `${t.joined} of 4 joined`;
    online.host = !!t.you_are_host;
    /** @type {HTMLButtonElement} */ ($('#starttable')).hidden = !online.host;
  }
}
async function goOnline(code) {
  stopOnline();
  const run = online.run;
  share = collector.enabled && /** @type {HTMLInputElement} */ ($('#share')).checked;
  say('#onlinemsg', 'Reaching the game server. If it was asleep this takes up to a minute…');
  for (const id of ['mktable', 'jointable']) /** @type {HTMLButtonElement} */ ($(`#${id}`)).disabled = true;
  try {
    online.client ??= new OnlineClient({ server: SERVER });
    const t = code ? await online.client.join(code, { share, wait: false }) : await online.client.create({ ruleset: pickedRuleset(), share });
    if (run !== online.run) return;
    $('#start').close();
    say('#onlinemsg', '');
    if (t.status === 'started') { await beginOnline(t.match_id, t.ruleset, run); return; }
    showLobby(t);
    waitTable(run);
  } catch (e) {
    say('#onlinemsg', /** @type {any} */ (e).message);
  } finally {
    for (const id of ['mktable', 'jointable']) /** @type {HTMLButtonElement} */ ($(`#${id}`)).disabled = false;
  }
}
async function beginOnline(matchId, rs, run) {
  const g = new OnlineGame({ client: /** @type {OnlineClient} */ (online.client), matchId, ruleset: rs, code: online.code });
  while (run === online.run && !(await g.next(0))) { /* the first round opens */ }
  if (run !== online.run) return;
  game = g; training = null; coachCache = null; roundShownAt = Date.now();
  ui = fresh(); rounds = []; changed = new Set(); gains = ''; shared = false; picks = {}; tour = null; tourShown = -1; $('#tour').hidden = true;
  online.sent = 0; online.move = [];
  document.body.classList.add('online');
  say('#sharestatus', '');
  online.ticker = setInterval(() => { if (game === g && !g.over && !document.querySelector('dialog[open]')) renderLock(view()); }, 1000);
  render();
  if (!store.get(`fo-help-seen-${rs}`)) { store.set(`fo-help-seen-${rs}`, '1'); openHelp(0); }
  watchRounds(g, run);
}
/** Follow the match: each time a round closes (everyone moved, or the clock ran out), show what happened. */
async function watchRounds(g, run) {
  while (run === online.run && game === g && !g.over) {
    const v = view();
    let nv;
    try { nv = await g.next(v.round); } catch (e) { if (run === online.run) { showError(/** @type {any} */ (e).message); } return; }
    if (!nv || run !== online.run || game !== g) continue;
    const moved = online.sent === v.round;
    const { was, before } = snapOf(v, moved ? online.move : ['You did not move in time, so you waited this round']);
    online.sent = 0;
    if (document.querySelector('#recap')?.open) $('#recap').close();
    finishRound(v, was, before);
  }
  if (game === g && g.over) { clearInterval(online.ticker); online.ticker = null; }
}
async function sendOnline(v) {
  const move = summary(v);
  const btn = /** @type {HTMLButtonElement|null} */ ($('#endround'));
  if (btn) btn.disabled = true;
  try {
    const r = await game.play(draftAction(v));
    if (r?.late) { showError('the round closed before your move arrived'); return; }
    online.sent = v.round; online.move = move;
  } catch (e) { say('#errbar', `The game server refused that move: ${/** @type {any} */ (e).message}`); }
  renderLock(view());
}
$('#toonline').addEventListener('click', (e) => { e.preventDefault(); showOnline(true); $('#onlinehead').scrollIntoView?.({ behavior: 'smooth', block: 'start' }); /** @type {HTMLElement} */ ($('#mktable')).focus(); });
$('#mktable').addEventListener('click', () => goOnline(null));
$('#jointable').addEventListener('click', () => {
  const code = /** @type {HTMLInputElement} */ ($('#joincode')).value.trim().toUpperCase();
  if (!/^[A-Z2-9]{4}$/.test(code)) { say('#onlinemsg', 'A table code is four letters and digits, like K7QX.'); return; }
  goOnline(code);
});
// Enter in the code box joins that table; without this it would submit the start form and begin a local match.
$('#joincode').addEventListener('keydown', (e) => {
  if (/** @type {KeyboardEvent} */ (e).key !== 'Enter') return;
  e.preventDefault(); /** @type {HTMLElement} */ ($('#jointable')).click();
});
$('#copylink').addEventListener('click', (e) => copyText(inviteLink(online.code), e.currentTarget));
$('#copyagent').addEventListener('click', (e) => copyText(agentCommand(online.code), e.currentTarget));
$('#copyprompt').addEventListener('click', (e) => copyText(agentPrompt(online.code), e.currentTarget));
$('#starttable').addEventListener('click', async () => {
  try { await online.client?.start(online.code); } catch (e) { say('#lobbymsg', /** @type {any} */ (e).message); }
});
$('#leavetable').addEventListener('click', () => {
  const code = online.code;
  stopOnline();
  online.client?.leave(code).catch(() => {});
  $('#lobby').close();
  openStart();
});
$('#lobby').addEventListener('cancel', (e) => e.preventDefault());

// ---------- render ----------
function render() {
  if (!game) return;
  const v = view();
  renderTop(v); renderBanner(v); renderKings(v); renderFeed(v); renderBoard(v); renderTileCard(v);
  renderCoach(v); renderYou(v); renderOffers(v); renderActs(v); renderOpts(v); renderSignal(v); renderLock(v);
  const simple = quick();
  for (const id of ['sighead', 'signal', 'offers']) $(`#${id}`).hidden = simple;
  // Quick is the first game: show one question at a time and keep only what that question needs.
  document.body.classList.toggle('clean', simple);
  $('#throne').hidden = simple && v.round < game.config.thronePrestigeFrom && !v.throne.holder;
  $('#peace').hidden = !v.peace;
  fitBoard();
  syncTour();
}

// Phones: size the map to the screen, so the whole board shows above the End round bar
// (upright) or fits the screen height beside the turn panel (sideways). Desktop keeps the CSS size.
function fitBoard() {
  const wrap = /** @type {HTMLElement|null} */ (document.querySelector('.boardwrap'));
  if (!wrap || !window.matchMedia) return;
  const side = window.matchMedia('(max-width: 950px) and (max-height: 520px) and (orientation: landscape)').matches;
  if (!side && !window.matchMedia('(max-width: 820px)').matches) { wrap.style.maxWidth = ''; return; }
  const H = window.visualViewport?.height || window.innerHeight;
  let room;
  if (side) room = Math.min(H - 16, window.innerWidth * 0.55);
  else {
    const top = wrap.getBoundingClientRect().top + window.scrollY;
    room = H - top - ($('#lock')?.offsetHeight || 0) - 28;
  }
  wrap.style.maxWidth = `${Math.round(Math.max(side ? 220 : 260, Math.min(600, room)))}px`;
}

function renderTop(v) {
  const cfg = game.config, [, e2, e3] = cfg.eraStarts;
  $('#round').textContent = v.status === 'over' ? 'Match over' : inTraining() ? `Training round ${v.round} of ${training.len}` : `Round ${v.round} of ${v.rounds}`;
  const eraName = ['', 'Settle', 'Contest', 'Collapse'][v.era];
  $('#eraline').textContent = `Era ${v.era} ${eraName} · ends after round ${v.eraEnds}. You are ${v.you.name}.`;
  const eras = [['Settle', 1, e2 - 1], ['Contest', e2, e3 - 1], ['Collapse', e3, cfg.rounds]];
  $('#eras').innerHTML = eras.map(([n, a, b], i) => `<li class="${i + 1 < v.era ? 'past' : i + 1 === v.era ? 'now' : ''}">${n} ${a}–${b}</li>`).join('');
  const t = v.throne;
  const l2 = t.sealed ? `Nobody can claim it before round ${e2}` : !cfg.coronationRounds ? `Pays its holder ${cfg.thronePrestigePerRound} Prestige a round` : v.round >= t.countFrom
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

/** Training: what is new this round, as a heading and one or two sentences. */
function trainNote(v) {
  const r = v.round, ok = unlocked(r);
  // The last training round is also the first scoring, so it says so after whatever is new.
  const last = r === training.len ? ` Your land is scored at the end of this round: ${scoreLine()}.` : '';
  if (r === 1) return ['Your first move: Claim', `Claim takes a tile next to your land. Tap a tile with a dot.${last}`];
  const now = ok.filter((t) => !unlocked(r - 1).includes(t))[0];
  if (now === 'harvest') return ['New move: Harvest', `${actHelp('harvest').split('. ').slice(0, 2).join('. ')}. Press Harvest under the map.${last}`];
  if (now === 'fortify') return ['New move: Fortify', `${actHelp('fortify')} Tap one of your tiles.${last}`];
  return last ? ['All three moves', `Use any of them.${last}`] : ['Claim, Harvest or Fortify', 'Pick any of the three.'];
}
const scoreLine = () => '1 Prestige for every 2 tiles, plus 1 per village';

/** Quick mode: the one thing to do now, as a question with its step number. */
function quickStep(v) {
  if (v.status === 'over' || v.you.waylaid) return null;
  const c = game.config, last = v.round === c.rounds, scoring = scoreRounds().includes(v.round);
  const extra = last ? 'Last round: your land scores double now.'
    : scoring ? 'Your land is scored at the end of this round.'
    : v.round === c.thronePrestigeFrom ? `The Throne at E5 opens now: ${c.thronePrestigePerRound} Prestige a round to whoever holds it.` : '';
  const picked = ui.picked ?? ui.tile;
  const tr = inTraining() ? trainNote(v) : null;
  if (tr && !ui.option && !picked) {
    const g = coachMove(v);
    const guide = g ? ` Guide: I'd ${nice(g.text).replace(/^./, (x) => x.toLowerCase())}${g.tile ? ', marked on the map' : ''}.` : '';
    return { n: 1, title: `Training ${v.round} of ${training.len} · ${tr[0]}`, body: `${tr[1]}${guide}`, use: !!g };
  }
  if (ui.option) return { n: 3, title: `Step 3 of 3 · Press End round ${v.round}`, body: `You chose: ${nice(ui.option.text)}. ${extra}`.trim() };
  if (picked) return { n: 2, title: `Step 2 of 3 · What do you want to do on ${picked}?`, body: 'Pick a move in the box under the map.' };
  const g = coachMove(v);
  // After Training the guide still marks a tile, but the choice is yours: no one-tap button.
  if (g) return { n: 1, title: 'Step 1 of 3 · Which tile do you want?', body: `Guide: I'd ${nice(g.text).replace(/^./, (x) => x.toLowerCase())}${g.tile ? `, marked on the map` : ''}. ${extra}`.trim() };
  return { n: 1, title: 'Step 1 of 3 · Which tile do you want?', body: `Tap a tile with a dot to claim it, or one of yours to fortify it. Or Harvest for double Grain. ${extra}`.trim() };
}

function renderBanner(v) {
  const el = $('#banner');
  const qs = quick() && !v.lord ? quickStep(v) : null;
  if (qs) {
    el.className = 'banner step';
    el.innerHTML = `<span class="stepn">${qs.n}</span><div><b>${esc(qs.title)}</b><p>${esc(qs.body)}</p></div>${qs.use ? '<button class="btn pri sm" data-coachuse type="button">Use this move</button>' : ''}`;
    return;
  }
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
  else if (v.era === 1) { ic = 'farm'; title = 'Era 1 · Settle'; body = `Grow your land. The Throne opens in round ${game.config.eraStarts[1]}. Prestige is scored at the end of rounds ${andList(scoreRounds())}.`; }
  else if (v.era === 2) { ic = 'throne'; title = 'Era 2 · Contest'; body = `The Throne pays ${game.config.thronePrestigePerRound} Prestige a round to whoever holds it. The era ends after round ${game.config.eraStarts[2] - 1}.`; }
  else if (!game.config.coronationRounds) { ic = 'prestige'; title = 'Era 3 · Collapse'; body = `Last stretch. Equal attack now takes a tile, upkeep rises to two thirds, and round ${game.config.rounds} scores double.`; }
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
  const mine = quick() && gains && v.round > 1 ? `<li class="gain">${icon('prestige', 'tok')}<span>${esc(gains)}</span></li>` : '';
  $('#feed').innerHTML = mine + (lines.length ? lines.map((l) => {
    const who = Object.keys(SEATS).find((n) => l.startsWith(n)) ?? (/lord/i.test(l) ? 'the lord' : '');
    return `<li class="${l.startsWith(v.you.name) || /^You /.test(l) ? 'mine' : ''}">${who ? tok(who) : icon('info', 'tok')}<span>${esc(cap(l))}</span></li>`;
  }).join('') : '<li class="empty">Nothing has happened yet. Pick a move and end the round.</li>');
}

function optsOf(v, type) { return v.options.filter((o) => o.type === type); }
function legalTiles(v) { return ui.type ? new Set(optsOf(v, ui.type).map((o) => o.tile).filter(Boolean)) : new Set(); }

function renderBoard(v) {
  const n = v.board.size, T = v.board.tiles;
  // Tile first, in every ruleset: before a move type is picked, a dot marks every tile where you can do something.
  const legal = !ui.type && v.status !== 'over' && !v.you.waylaid ? new Set(v.options.map((o) => o.tile).filter(Boolean)) : legalTiles(v);
  const coachTile = coachMove(v)?.tile ?? null;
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
      legal.has(t.tile) ? 'legal' : '', (ui.option?.tile ?? ui.picked) === t.tile ? 'sel' : '', v.lord?.target === t.tile ? 'target' : '', changed.has(t.tile) ? 'changed' : '', coachTile === t.tile && !ui.option ? 'coached' : ''].filter(Boolean).join(' ');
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
  const lab = ui.picked ?? ui.hover ?? ui.option?.tile ?? ui.tile;
  const t = lab && v.board.tiles.find((x) => x.tile === lab);
  // A tapped tile opens its moves right next to it (a bottom sheet on a phone), so they are never off screen.
  const pop = !!(t && ui.picked === t.tile && v.status !== 'over');
  $('#tilecard').setAttribute('class', pop ? 'tilecard pop' : 'tilecard');
  if (!t) {
    const h = v.status === 'over' || v.you.waylaid ? null : optsOf(v, 'harvest')[0];
    $('#tilecard').innerHTML = '<b>Tap a tile to see what it is and what you can do there.</b>Your land has your colour, border and shape.'
      + (h ? `<p class="alt">No tile needed: <button class="linkbtn" data-opt="${h.id}">Harvest (double income)</button></p>` : '');
    return;
  }
  const royal = t.terrain === 'mine' && game.board.royal[COL.indexOf(t.tile[0]) + (Number(t.tile.slice(1)) - 1) * 9];
  const lines = [YIELD[t.terrain] ?? ''];
  if (royal) lines.push('A Royal Mine: one of the four tiles that touch the Throne.');
  if (t.terrain !== 'river' && t.terrain !== 'castle') lines.push(t.owner ? `Defends at ${tileDefence(v, t)}.` : 'Neutral: defends at 0. Claiming costs 1 Grain.');
  const b = v.board.bounties.find((x) => x.tile === t.tile);
  if (b) lines.push(`Bounty: +${b.amount} ${b.type === 'gold' ? 'Gold' : 'Grain'} a round to the owner until round ${b.until}.`);
  if (t.cutOff) lines.push('Cut off from its castle: pays nothing and turns neutral if still cut off next round.');
  if (v.lord?.target === t.tile) lines.push(`The foreign lord attacks here at ${v.lord.attack} this round.`);
  const owner = t.owner ? ` · ${t.owner === v.you.name ? 'yours' : `held by ${t.owner}`}` : '';
  const head = `<b>${esc(t.tile)} · ${esc(royal ? 'Royal Mine' : cap(t.terrain === 'plain' ? 'plains' : t.terrain))}${esc(owner)}</b><p class="facts">${lines.filter(Boolean).map(esc).join(' ')}</p>`;
  // Tile first: every move you can make on this tile, right under the map.
  const all = v.status === 'over' || v.you.waylaid ? [] : v.options.filter((o) => o.tile === t.tile);
  const order = ['claim', 'fortify', 'support', 'raid', 'court', 'scheme'];
  all.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  // A sealed Court bid comes in several sizes: show them as one row of bids, not one button each.
  const bids = all.filter((o) => o.type === 'court'), moves = all.filter((o) => o.type !== 'court');
  const harvest = optsOf(v, 'harvest')[0];
  const optBtn = (o) => `<button class="opt" data-opt="${o.id}" aria-pressed="${ui.option?.id === o.id}">${icon(o.type)}<span>${esc(nice(o.text))}<small>${esc(actHelp(o.type).split('. ')[0])}.</small>${o.breaksPact ? `<span class="w">${icon('warning', 'i s')}Breaks your pact. Everyone will see it.</span>` : ''}</span><span class="c">${price(o.cost)}</span></button>`;
  const court = bids.length ? `<div class="opt bids">${icon('court')}<span>Court ${esc(t.tile)} with a sealed bid<small>${esc(actHelp('court').split('. ')[0])}.</small></span><span class="seg">${bids.map((o) => `<button type="button" data-opt="${o.id}" aria-pressed="${ui.option?.id === o.id}">${o.action.bid} Gold</button>`).join('')}</span></div>` : '';
  const list = all.length
    ? `<h3>What you can do on ${esc(t.tile)}</h3><div class="here">${moves.map(optBtn).join('')}${court}</div>`
    : v.status === 'over' ? '' : t.owner && t.owner !== v.you.name && t.owner !== 'the lord' && !quick() ? `<p class="none">No move on ${esc(t.tile)} itself this round.</p>` : `<p class="none">Nothing you can do on ${esc(t.tile)} this round. ${inTraining() && !unlocked(v.round).includes('fortify') ? 'Tap a tile with a dot to claim it.' : 'Tap a tile next to your land to claim it, or one of your own to fortify it.'}</p>`;
  const alts = [harvest ? `<button class="linkbtn" data-opt="${harvest.id}">Harvest (double income)</button>` : '', optsOf(v, 'raid').length ? '<button class="linkbtn" data-act="raid">Raid a neighbour</button>' : ''].filter(Boolean);
  const more = v.status === 'over' || v.you.waylaid || !alts.length ? '' : `<p class="alt">No tile needed: ${alts.join(' ')}</p>`;
  const close = pop ? `<button type="button" class="x" data-unpick aria-label="Close ${esc(t.tile)}">${'\u00d7'}</button>` : '';
  $('#tilecard').innerHTML = close + head + list + toward(v, t, optBtn) + more;
  placeCard(t.tile);
}

// Desktop: float the card beside the tapped tile and keep it inside the window. Phone: CSS makes it a sheet above the End round bar.
function placeCard(tile) {
  const card = /** @type {HTMLElement} */ ($('#tilecard'));
  card.style.left = ''; card.style.top = ''; card.style.bottom = '';
  if (!card.className.includes('pop') || typeof card.getBoundingClientRect !== 'function') return;
  const W = window.innerWidth, H = window.visualViewport?.height || window.innerHeight;
  const lock = document.querySelector('#lock');
  if (W <= 820 && !(H <= 520 && W > H)) {
    const lr = lock?.getBoundingClientRect?.();
    if (lr && lr.height) card.style.bottom = `${Math.max(8, Math.round(H - lr.top + 8))}px`;
    return;
  }
  const el = document.querySelector(`.tile[data-t="${tile}"]`), col = card.parentElement;
  if (!el || !col) return;
  const tr = el.getBoundingClientRect(), cr = col.getBoundingClientRect(), me = card.getBoundingClientRect();
  const right = tr.left + tr.width / 2 < cr.left + cr.width / 2;
  let x = right ? tr.right + 10 : tr.left - 10 - me.width;
  x = Math.max(8, Math.min(x, W - me.width - 8));
  let y = tr.top - 12;
  y = Math.max(8, Math.min(y, H - me.height - 8));
  card.style.left = `${Math.round(x - cr.left)}px`;
  card.style.top = `${Math.round(y - cr.top)}px`;
}

/** Simple and Full rules: on another king's tile, the moves aimed at that king and the signal you can send them. */
function toward(v, t, optBtn) {
  const k = v.kings.find((x) => x.name === t.owner && !x.you);
  if (!k || quick() || v.status === 'over') return '';
  const at = v.you.waylaid ? [] : v.options.filter((o) => !o.tile && o.king === k.name);
  const partner = k.pacts.includes(v.you.name);
  const pacts = partner ? [] : game.config.pactTypes.filter((p) => p !== 'JOINT_CLAIM');
  const on = (sig, val) => ui.sig === sig && (sig === 'wedding' ? ui.wedding : ui.king) === k.name && (val == null || (sig === 'stance' ? ui.stance : ui.pact) === val);
  const b = (key, label, pressed) => `<button type="button" data-dip="${key}" aria-pressed="${pressed}">${esc(label)}</button>`;
  const stance = `<div class="row"><span class="lab">Stance</span><div class="seg">${[['ally', 'Ally'], ['neutral', 'Neutral'], ['hostile', 'Hostile']].map(([s, l]) => b(`stance:${s}:${k.name}`, l, on('stance', s))).join('')}</div></div>`;
  const offer = pacts.length || v.you.wedding ? `<div class="row"><span class="lab">Offer</span><div class="seg">${pacts.map((p) => b(`pact:${p}:${k.name}`, p === 'TRUCE' ? 'Truce' : 'Non-aggression', on('pact', p))).join('')}${v.you.wedding ? b(`wedding::${k.name}`, 'Royal wedding', on('wedding')) : ''}</div></div>` : '';
  const now = `Now: you are ${k.yoursToThem.toLowerCase()} toward ${k.name}${partner ? ', and you have a pact' : ''}. One signal a round; picking one replaces the other.`;
  return `<h3>Toward ${esc(k.name)}</h3>${at.length ? `<div class="here">${at.map(optBtn).join('')}</div>` : ''}<div class="dip">${stance}${offer}<span class="why">${esc(now)}</span></div>`;
}

// ---------- guided mode ----------
/** @type {{round:number, training:boolean, o:any}|null} */
let coachCache = null;
/** In training, the guide suggests the move that just unlocked, so you try each one once. */
function trainPick(v) {
  const prev = v.round > 1 ? unlocked(v.round - 1) : [];
  const now = unlocked(v.round).filter((t) => !prev.includes(t));
  if (now.includes('harvest')) return optsOf(v, 'harvest')[0] ?? null;
  if (now.includes('fortify')) { const f = optsOf(v, 'fortify'); return f.find((o) => o.threatened) ?? f[0] ?? null; }
  return null;
}
function coachMove(v) {
  if (!guided || !game || v.status === 'over' || v.you.waylaid) return null;
  if (coachCache?.round !== v.round || coachCache.training !== inTraining()) {
    coachCache = { round: v.round, training: inTraining(), o: (inTraining() ? trainPick(v) : null) ?? game.suggest(v.options) ?? optsOf(v, 'harvest')[0] ?? optsOf(v, 'claim')[0] ?? null };
  }
  return coachCache.o;
}
function coachTips(v) {
  const c = game.config, y = v.you, tips = [];
  const last = v.round === c.rounds, scoring = scoreRounds().includes(v.round);
  if (v.round === 1) tips.push('Your land is the tiles in your colour. A dot marks a tile next to your land that you can claim. Neutral tiles cost 1 Grain and defend at 0, so a claim on one nearly always works.');
  const threat = v.options.filter((o) => o.type === 'fortify' && o.threatened).map((o) => o.tile);
  if (threat.length) tips.push(`${threat.slice(0, 2).join(' and ')} ${threat.length > 1 ? 'are' : 'is'} next to another king and could be taken. Fortify adds 2 to a tile's defence for this round and next.`);
  if (y.grain < 2 && v.round > 1) tips.push(`You have ${y.grain} Grain, not enough for a good claim. Harvest is free and doubles what your land pays this round.`);
  else if (y.upkeep > y.income.grain) tips.push(`Your upkeep (${y.upkeep}) is more than your income (${y.income.grain}). Farms and villages pay Grain; plains and forests do not. A Harvest round helps.`);
  if (v.round === c.thronePrestigeFrom) tips.push(`The Throne at E5 opens this round. Whoever holds it at the end of a round gets ${c.thronePrestigePerRound} Prestige. You reach it through a Royal Mine next to it.`);
  if (last) tips.push('Last round. Your land is scored now and counts double, so holding tiles matters more than anything else.');
  else if (scoring) tips.push(`Your land is scored at the end of this round: 1 Prestige for every 2 tiles, plus 1 per village.`);
  if (v.round > 1 && !tips.length) tips.push('Keep growing toward farms and villages, and keep your land linked to your castle.');
  return tips;
}
function renderCoach(v) {
  const el = $('#coach');
  // Quick has one guide, in the step banner above the map, so this box only shows in the fuller rule sets.
  if (!guided || v.status === 'over' || quick()) { el.hidden = true; return; }
  el.hidden = false;
  const o = coachMove(v), locked = !!ui.option;
  const tips = coachTips(v).slice(0, quick() ? 1 : 99).map((t) => `<li>${esc(t)}</li>`).join('');
  const sug = o ? `<p class="cm"><b>I'd ${esc(nice(o.text).replace(/^./, (x) => x.toLowerCase()))}.</b> ${esc(actHelp(o.type).split('. ')[0])}.${o.tile ? ` It is marked on the map.` : ''}</p>` : '';
  const btn = o && ui.option?.id !== o.id ? '<button id="coachuse" class="btn pri" type="button">Use this move</button>' : '';
  const next = locked ? '<p class="cn">Your move is set. Press <b>End round</b> to play it.</p>' : '';
  const again = quick() && v.round === 1 && !tour && !inTraining() ? '<button class="linkbtn" id="tourbtn" type="button">Show me around</button>' : '';
  el.innerHTML = `<div class="head"><h2>${icon('info', 'i')}Guide</h2><span>${again}<button class="linkbtn" id="coachoff" type="button">Turn off</button></span></div><ul>${tips}</ul>${sug}${btn}${next}`;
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
  rows.push(['prestige', 'Prestige', `${y.prestige}`, `Scored after rounds ${andList(scoreRounds())}: 1 per 2 tiles, +1 per village`, false]);
  if (!quick()) rows.push(['upkeep', 'Upkeep', `${y.upkeep}`, y.grain + inc.grain < y.upkeep ? 'Short: you will lose your farthest tile' : 'Grain: half your land, rounded down', y.grain + inc.grain < y.upkeep]);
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
  const shown = ACTS.filter(([t]) => (t !== 'court' || cfg.courtEnabled) && (t !== 'scheme' || cfg.schemesEnabled) && allowed(t));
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
    return `<button class="act" data-act="${t}" title="${esc(actHelp(t))}" aria-pressed="${ui.type === t}" ${dis ? 'disabled' : ''}>${icon(ic)}<b>${name}</b><span>${v.you.waylaid ? 'Waylaid' : costOf(t, os)}</span></button>`;
  }).join('');
}

function nice(text) {
  return cap(text.split(' | ')[0].replace(/^([A-Z]+)\b/, (m) => m[0] + m.slice(1).toLowerCase()).replace(/\bthe lord\b/, 'the lord'));
}
const price = (c) => [c.grain ? `${c.grain} Grain` : '', c.gold ? `${c.gold} Gold` : ''].filter(Boolean).join(', ') || 'Free';

function renderOpts(v) {
  const el = $('#opts');
  if (!ui.type) { el.innerHTML = v.status === 'over' ? '' : '<p class="hint">Tap a tile with a dot to see every move there, or start from an action here. Hold the pointer over an action to read what it does.</p>'; return; }
  let os = optsOf(v, ui.type);
  const what = `<p class="what">${icon(ui.type)}<span><b>${cap(ui.type)}.</b> ${esc(actHelp(ui.type))}</span></p>`;
  const tiles = os.some((o) => o.tile);
  if (ui.tile) os = os.filter((o) => o.tile === ui.tile);
  const lead = tiles && !ui.tile ? `<p class="hint">Pick a tile on the map, or choose from the list.</p>` : ui.tile ? `<p class="hint">On ${esc(ui.tile)}. <button class="btn" data-clear style="min-height:30px">Show all</button></p>` : '';
  const sorted = [...os].sort((a, b) => (a.outcome === 'takes it' ? 0 : 1) - (b.outcome === 'takes it' ? 0 : 1) || (b.threatened ? 1 : 0) - (a.threatened ? 1 : 0));
  el.innerHTML = what + (ui.suggested && ui.option ? `<p class="hint sug">Suggested: ${esc(nice(ui.option.text))}. It is only a starting point; change it if you like.</p>` : '') + lead + sorted.map((o) => `<button class="opt" data-opt="${o.id}" aria-pressed="${ui.option?.id === o.id}"><span>${esc(nice(o.text))}${o.breaksPact ? `<span class="w">${icon('warning', 'i s')}This breaks your pact. Everyone will see it.</span>` : ''}</span><span class="c">${price(o.cost)}</span></button>`).join('');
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
  if (game.online && v.status !== 'over' && online.sent === v.round) {
    $('#lock').innerHTML = `<p>${esc(online.move.join(' · '))}<span class="wait">Move sent. Waiting for the other kings${clock(v)}.</span></p><button class="btn pri" id="endround" disabled>${icon('lock')}Waiting…</button>`;
    return;
  }
  if (v.status === 'over') { $('#lock').innerHTML = `<p>The match is over.<span>Start a new one when you're ready.</span></p><button class="btn pri" id="results">See results</button>`; return; }
  const s = summary(v);
  const needTile = ui.type && !ui.option;
  const step = v.you.waylaid ? 'You were waylaid and lose your action this round. End the round when ready.'
    : quick() ? (ui.option ? 'Ready. Press End round.' : optsOf(v, 'harvest').length ? 'Pick a tile on the map, or Harvest.' : 'Pick a tile on the map first.')
    : !ui.type ? 'Step 1: tap a tile with a dot, or pick an action.'
    : needTile ? 'Step 2: tap a tile with a dot on the map, or pick from the list.'
    : 'Ready. Add a signal if you like, then end the round.';
  const left = game.online ? ` The round closes${clock(v)}.` : '';
  $('#lock').innerHTML = `<p>${esc(s.join(' · '))}<span>${esc(step + left)}</span></p><button class="btn pri" id="endround">${icon('lock')}${game.online ? 'Send move' : `End round ${v.round}`}</button>`;
}

// ---------- play ----------
/** What the round results compare against: your numbers and who owned each tile before the round. */
function snapOf(v, move = summary(v)) {
  const meB = v.kings.find((k) => k.you);
  return { was: { grain: meB.grain, gold: meB.gold ?? 0, prestige: meB.prestige, tiles: meB.tiles, move }, before: new Map(v.board.tiles.map((t) => [t.tile, t.owner])) };
}
function endRound() {
  const v = view();
  if (game.online) { sendOnline(v); return; }
  const { was, before } = snapOf(v);
  // For the study: whether the guide suggested a move this round, and whether the person played that same move.
  const g = coachMove(v);
  game.play(draftAction(v), { thinkMs: Date.now() - roundShownAt, ...(g ? { coached: ui.option?.id === g.id } : {}) });
  finishRound(v, was, before);
}
function finishRound(v, was, before) {
  const g = game;
  roundShownAt = Date.now();
  shareMatch();
  const nv = view();
  changed = new Set(nv.board.tiles.filter((t) => before.get(t.tile) !== t.owner).map((t) => t.tile));
  rounds.push({ round: v.round, lines: nv.lastRound });
  ui = { ...fresh(), sig: 'none' };
  if (inTraining() && v.round >= training.len) { training.done = true; store.set('fo-training-done', '1'); }
  render();
  // Quick and Training: the reveal is the round's result, so no results pop-up follows it. What changed for you is
  // on your reveal card and stays in the Last round panel beside the map. The fuller rule sets keep the pop-up.
  if (quick()) gains = gainLine(nv, was, before, v.round);
  playReveal(nv, before, () => {
    if (game !== g) return;
    if (quick()) {
      renderFeed(view());
      flashFeed();
      if (training?.done && !training.shown) { training.shown = true; showTrain(); }
      else if (game.over && !$('#end').open) showEnd();
      syncTour();
      return;
    }
    showRecap(v, nv, was, before);
    if (training?.done && !training.shown) $('#recapnext').textContent = 'Finish training';
    syncTour();
  });
}

/** Quick: what last round changed for you, in one line ("You: +1 tile, +3 Grain. Round 3 was scored."). */
function gainLine(nv, was, before, round) {
  const me = nv.kings.find((k) => k.you);
  const d = (n, one, many = one) => (n === 0 ? '' : `${n > 0 ? '+' : '−'}${Math.abs(n)} ${Math.abs(n) === 1 ? one : many}`);
  const parts = [d(me.tiles - was.tiles, 'tile', 'tiles'), d(me.grain - was.grain, 'Grain'), d(me.prestige - was.prestige, 'Prestige')].filter(Boolean);
  const lost = nv.board.tiles.filter((t) => before.get(t.tile) === me.name && t.owner !== me.name).map((t) => t.tile);
  const why = scoreRounds().includes(round) ? `Round ${round} was scored${round === game.config.rounds ? ', counted double' : ''}.` : '';
  return [parts.length ? `You: ${parts.join(', ')}.` : 'You: no change.', lost.length ? `You lost ${lost.join(', ')}.` : '', why].filter(Boolean).join(' ');
}
function flashFeed() {
  const el = /** @type {HTMLElement|null} */ ($('#feed'));
  if (!el) return;
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}

// ---------- round reveal ----------
// After End round, all four moves flip over at once, each claim marches to its tile, and clashes spark, before the
// round results open. It only plays the view's own last-round lines (reveal.js). A tap or a key skips it; with
// reduced motion, or where the page cannot animate, the results open straight away.
/** @type {{ finish: () => void }|null} */
let revealing = null;
const canAnimate = () => typeof window.matchMedia === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  && typeof document.body?.animate === 'function' && typeof document.body?.getBoundingClientRect === 'function';
const RV = { flip: 130, hold: 1050, march: 560, settle: 1650, end: 2350 };
/** @param {any} nv @param {Map<string, string|null>} before @param {() => void} done */
function playReveal(nv, before, done) {
  revealing?.finish();
  const wrap = /** @type {HTMLElement|null} */ ($('.boardwrap')), boardEl = /** @type {HTMLElement|null} */ ($('#board'));
  if (!canAnimate() || !wrap || !boardEl) { done(); return; }
  const cards = revealCards(nv.kings.map((k) => k.name), nv.lastRound);
  const T = nv.board.tiles;
  const wr = wrap.getBoundingClientRect();
  const centre = (/** @type {string} */ t) => { const r = tileEl(t)?.getBoundingClientRect(); return r ? { x: r.left - wr.left + r.width / 2, y: r.top - wr.top + r.height / 2, w: r.width } : null; };
  const layer = document.createElement('div');
  layer.className = 'rv'; layer.setAttribute('aria-hidden', 'true');
  const me = nv.you.name;
  layer.innerHTML = `<div class="rvcards">${cards.map((c, i) => `<div class="rvcard${c.name === me ? ' me' : ''}" style="--d:${i * RV.flip}ms;--c:${SEATS[c.name]?.c ?? '#999'}">
    <div class="rvback">${icon('lock')}</div>
    <div class="rvface">${tok(c.name)}<b>${esc(c.name === me ? 'You' : c.name)}</b><span>${c.act ? icon(c.act) : ''}${esc(cardText(c))}</span></div></div>`).join('')}</div>
    <button class="rvskip" type="button">Skip</button>`;
  wrap.appendChild(layer);
  document.body.classList.add('revealing');
  // Tiles that changed hands keep their old colour until the march arrives.
  const held = [...changed].map((t) => {
    const el = tileEl(t);
    if (!el) return null;
    const keep = el.getAttribute('style') ?? '', was = SEATS[before.get(t) ?? ''];
    el.classList.remove('changed'); el.classList.add('rvhold');
    el.setAttribute('style', was ? `background:${was.t}` : '');
    return { el, keep };
  }).filter(Boolean);
  const timers = [];
  const at = (ms, f) => timers.push(setTimeout(f, ms));
  const settle = () => {
    for (const h of held) { if (!h) continue; h.el.setAttribute('style', h.keep); h.el.classList.remove('rvhold'); void h.el.offsetWidth; h.el.classList.add('changed'); }
    held.length = 0;
  };
  let over = false;
  const finish = () => {
    if (over) return;
    over = true;
    timers.forEach(clearTimeout);
    settle();
    layer.remove();
    document.body.classList.remove('revealing');
    document.removeEventListener('keydown', onKey, true);
    revealing = null;
    done();
  };
  const onKey = (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Tab') return; e.preventDefault(); finish(); };
  document.addEventListener('keydown', onKey, true);
  layer.addEventListener('pointerdown', (e) => { e.preventDefault(); finish(); });
  layer.querySelector('.rvskip')?.addEventListener('click', finish);
  revealing = { finish };

  // Act 1: the cards flip, one king after another.
  at(20, () => layer.classList.add('flip'));
  // Act 2: the cards step aside and each move plays out on the map.
  at(RV.hold, () => {
    layer.classList.add('play');
    for (const c of cards) {
      const seat = SEATS[c.name];
      if (!seat || !c.act) continue;
      if (c.act === 'claim' && c.tile) {
        const from = marchFrom(T, before, c.name, c.tile), a = from && centre(from), b = centre(c.tile);
        if (!a || !b) continue;
        const piece = document.createElement('div');
        piece.className = 'rvtok';
        piece.style.cssText = `left:${a.x}px;top:${a.y}px;width:${b.w * 0.62}px;height:${b.w * 0.62}px;color:${seat.c}`;
        piece.innerHTML = `<svg aria-hidden="true"><use href="#i-seat-${seat.s}"/></svg>`;
        layer.appendChild(piece);
        const dx = b.x - a.x, dy = b.y - a.y, back = c.outcome !== 'took';
        piece.animate(back
          ? [{ transform: 'translate(-50%,-50%)' }, { transform: `translate(calc(-50% + ${dx * 0.72}px),calc(-50% + ${dy * 0.72}px))`, offset: 0.7 }, { transform: 'translate(-50%,-50%)', opacity: 0 }]
          : [{ transform: 'translate(-50%,-50%)' }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`, offset: 0.8 }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(1.5)`, opacity: 0 }],
        { duration: back ? RV.march * 1.6 : RV.march * 1.25, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
      } else if (c.act !== 'wait') {
        // Fortify, support and court pop up on their tile; harvest and raid on the king's castle.
        const on = c.tile ?? T.find((t) => t.terrain === 'castle' && t.owner === c.name)?.tile;
        const b = on && centre(on);
        if (!b) continue;
        const pop = document.createElement('div');
        pop.className = `rvpop ${c.act}`;
        pop.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w * 0.7}px;height:${b.w * 0.7}px;--c:${seat.c}`;
        pop.innerHTML = icon(c.act);
        layer.appendChild(pop);
      }
    }
  });
  // Act 3: land changes colour, and every clash sparks and shakes the map.
  at(RV.hold + RV.march, () => {
    settle();
    const clash = clashTiles(cards);
    for (const t of clash) {
      const b = centre(t);
      if (!b) continue;
      const s = document.createElement('div');
      s.className = 'rvspark';
      s.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w * 1.6}px;height:${b.w * 1.6}px`;
      s.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>';
      layer.appendChild(s);
    }
    if (clash.length) boardEl.animate([{ transform: 'none' }, { transform: 'translate(-4px,1px)' }, { transform: 'translate(4px,-1px)' }, { transform: 'translate(-2px,0)' }, { transform: 'none' }], { duration: 320 });
    layer.querySelectorAll('.rvcard').forEach((el, i) => {
      const o = outcomeText(cards[i]);
      if (o) el.querySelector('.rvface span')?.insertAdjacentHTML('afterend', `<em>${esc(o)}</em>`);
      // Quick: your own card also says what the round gave you, since no results pop-up follows.
      if (cards[i].name === me && gains) el.querySelector('.rvface')?.insertAdjacentHTML('beforeend', `<small class="rvgain">${esc(gains.replace(/^You: /, ''))}</small>`);
    });
  });
  // Quick holds the cards a little longer, since your card now carries what the round gave you.
  at(quick() ? RV.end + 900 : RV.end, finish);
}

/** Training is over: how it went, then keep playing this match to the end or start a new Quick match. */
function showTrain() {
  const v = view(), me = v.kings.find((k) => k.you);
  const place = 1 + v.kings.filter((k) => k.prestige > me.prestige).length;
  const top = Math.max(...v.kings.map((k) => k.prestige));
  $('#trainline').textContent = `After ${training.len} rounds you have ${me.prestige} Prestige and ${me.tiles} tiles. ` + (place === 1
    ? 'You are in the lead.'
    : `The leader has ${top}. Scoring is mostly land, so claiming tiles is how you catch up.`);
  const c = game.config;
  $('#trainlist').innerHTML = [
    'You have used Claim, Harvest and Fortify: every move in Quick.',
    `A full Quick match is ${c.rounds} rounds. Land is scored after rounds ${andList(scoreRounds())}, and the last one counts double.`,
    `From round ${c.thronePrestigeFrom} the Throne at E5 pays ${c.thronePrestigePerRound} Prestige a round to whoever holds it.`,
  ].map((l) => `<li>${esc(l)}</li>`).join('');
  $('#trainkeep').textContent = `Keep playing to round ${c.rounds}`;
  openDlg('#train');
  $('#trainkeep').focus();
}

function showRecap(v, nv, was, before) {
  const me = nv.kings.find((k) => k.you), name = me.name;
  const lines = nv.lastRound ?? [];
  const mine = lines.filter((l) => l.includes(name) || /\byou\b/i.test(l));
  const gained = nv.board.tiles.filter((t) => t.owner === name && before.get(t.tile) !== name).map((t) => t.tile);
  const lost = nv.board.tiles.filter((t) => before.get(t.tile) === name && t.owner !== name).map((t) => t.tile);
  const delta = (a, b) => { const d = b - a; return d > 0 ? `<b class="up">+${d}</b>` : d < 0 ? `<b class="down">${d}</b>` : '<b class="same">no change</b>'; };
  const stats = [['grain', 'Grain', was.grain, me.grain], ...(me.gold != null ? [['gold', 'Gold', was.gold, me.gold]] : []), ['prestige', 'Prestige', was.prestige, me.prestige], ['castle', 'Land (tiles)', was.tiles, me.tiles]];
  const notes = [];
  if (gained.length) notes.push(`You took ${gained.join(', ')}.`);
  if (lost.length) notes.push(`You lost ${lost.join(', ')}.`);
  if (scoreRounds().includes(v.round)) notes.push(`Round ${v.round} was a scoring round: every king gained Prestige for land and villages${v.round === game.config.rounds ? ', counted double' : ''}.`);
  if (v.round >= game.config.thronePrestigeFrom && nv.throne?.holder === name) notes.push('You hold the Throne: 2 Prestige a round.');
  $('#recaphead').textContent = `Round ${v.round} results`;
  $('#recapbody').innerHTML = `<p class="big">You chose: ${esc(was.move.join(' · '))}</p>
    ${mine.length ? `<ul class="mine">${mine.map((l) => `<li>${esc(cap(l))}</li>`).join('')}</ul>` : ''}
    <div class="stats">${stats.map(([i, l, a, b]) => `<div>${icon(i)}<span>${l}</span><strong>${b}</strong>${delta(a, b)}</div>`).join('')}</div>
    ${notes.length ? `<p>${esc(notes.join(' '))}</p>` : ''}
    <h3>Everything that happened</h3>
    <ul class="all">${lines.map((l) => `<li>${esc(cap(l))}</li>`).join('') || '<li>Nothing happened.</li>'}</ul>
    <p class="fine">Income and upkeep are already counted in the numbers above.</p>`;
  $('#recapnext').textContent = game.over ? 'See final results' : `Play round ${nv.round}`;
  openDlg('#recap');
}
function showEnd() {
  const r = game.result();
  const me = r.rows.find((x) => x.you);
  const BOT = { expander: 'Expander', raider: 'Raider', diplomat: 'Diplomat', betrayer: 'Betrayer', throneRusher: 'Throne rusher' };
  $('#endtitle').textContent = r.lordWon ? 'The foreign lord won' : me.place === 1 ? 'You won' : `You placed ${['', 'first', 'second', 'third', 'fourth'][me.place]}`;
  const how = r.reason === 'coronation' || r.reason === 'sudden' ? 'by coronation' : r.lordWon ? '' : 'on Prestige';
  $('#endline').textContent = `${r.winner ? `${cap(r.winner)} won ${how}`.trim() : 'No winner'} after round ${r.round}.${r.lordWon ? ' Every king’s rank bonus is halved.' : ''}`;
  const shown = /** @type {any} */ (game).reveal?.kings ?? [];
  const played = (/** @type {any} */ x) => {
    if (x.you) return 'You';
    if (!game.online) return esc(BOT[x.bot] ?? x.bot);
    const k = shown.find((/** @type {any} */ y) => y.name === x.name);
    return k ? WAS[k.was] ?? esc(k.was) : 'Another player';
  };
  $('#endrows').innerHTML = r.rows.map((x) => `<tr class="${x.you ? 'me' : ''}"><td>${x.place}</td><td>${tok(x.name)} ${esc(x.name)}${x.you ? ' (you)' : ''}</td><td>${x.prestige}</td><td>${played(x)}</td></tr>`).join('');
  renderWhoAI();
  openDlg('#end');
}

// ---------- who's the AI ----------
// After an online match the person guesses which of the other three kings were people and which were AI. Only then
// does the page fetch the record that says how each king joined. One guess a match, kept with the record for the study.
const WAS = /** @type {Record<string, string>} */ ({ person: 'Person', agent: 'AI agent', 'house-bot': 'House bot' });
function renderWhoAI() {
  const box = $('#whoai');
  if (!game?.online || !game.over) { box.hidden = true; return; }
  box.hidden = false;
  const g = /** @type {any} */ (game), rev = g.reveal, me = game.result().rows.find((x) => x.you)?.name;
  const others = game.result().rows.map((x) => x.name).filter((n) => n !== me);
  $('#whoaido').hidden = !!rev;
  if (!rev) {
    $('#whoailine').textContent = 'Some kings at this table may have been people and some AI. Guess each one, then see who was who.';
    $('#whoaipicks').innerHTML = others.map((n) => `<div class="pick"><span>${tok(n)} ${esc(n)}</span><div class="seg" role="group" aria-label="${esc(n)}">${
      [['person', 'Person'], ['ai', 'AI']].map(([v, l]) => `<button type="button" data-g="${esc(n)}" data-v="${v}" aria-pressed="${picks[n] === v}">${l}</button>`).join('')}</div></div>`).join('');
    /** @type {HTMLButtonElement} */ ($('#whoaigo')).disabled = guessing || others.some((n) => !picks[n]);
    return;
  }
  const people = rev.kings.filter((/** @type {any} */ k) => k.was === 'person').length;
  const cheer = rev.skipped ? '' : rev.right === rev.of ? ' Sharp eyes.' : rev.right === 0 ? ' They fooled you every time.' : '';
  $('#whoailine').textContent = rev.skipped
    ? `Here is who was who: ${people ? `${people} other ${people === 1 ? 'king was a person' : 'kings were people'}` : 'every other king was AI'}.`
    : `You spotted ${rev.right} of ${rev.of}.${cheer}`;
  $('#whoaipicks').innerHTML = rev.kings.map((/** @type {any} */ k) => `<div class="pick ${k.right === true ? 'ok' : k.right === false ? 'no' : ''}"><span>${tok(k.name)} ${esc(k.name)}</span><span>${
    k.said ? `You said ${k.said === 'ai' ? 'AI' : 'Person'}. ` : ''}<b>${WAS[k.was] ?? esc(k.was)}</b>${k.right === true ? ' ✓' : k.right === false ? ' ✗' : ''}</span></div>`).join('');
}
/** Send the guess (or a skip); then the results table and the reveal show how each king really joined. */
async function sendGuess(/** @type {boolean} */ skip) {
  if (!game?.online || guessing) return;
  guessing = true;
  renderWhoAI();
  try {
    await /** @type {any} */ (game).guess(skip ? null : picks);
    showEnd();
  } catch (e) {
    $('#whoailine').textContent = `${/** @type {Error} */ (e).message} Try again in a moment.`;
  } finally {
    guessing = false;
    if (!(/** @type {any} */ (game).reveal)) renderWhoAI();
  }
}
$('#whoaipicks').addEventListener('click', (e) => {
  const b = /** @type {HTMLElement} */ (e.target).closest('[data-g]');
  if (!b || /** @type {any} */ (game)?.reveal) return;
  picks[b.dataset.g] = /** @type {'person' | 'ai'} */ (b.dataset.v);
  renderWhoAI();
});
$('#whoaigo').addEventListener('click', () => sendGuess(false));
$('#whoaiskip').addEventListener('click', () => sendGuess(true));

// ---------- walkthrough ----------
// The first Quick match opens with a walkthrough on the real page: a spotlight on one thing at a time, a short note
// beside it, and the step moves on when the player does it (tap the tile, press Claim, end the round).
/** @type {{ at: number, castle: string, tile: string, optId: string, round: number } | null} */
let tour = null;
const tileEl = (/** @type {string} */ t) => /** @type {HTMLElement|null} */ (document.querySelector(`[data-t="${t}"]`));
function tourSteps() {
  const T = /** @type {NonNullable<typeof tour>} */ (tour), v = view(), me = v.you.name;
  const took = v.board.tiles.find((x) => x.tile === T.tile)?.owner === me;
  /** @type {{ title: string, text: string, el: () => HTMLElement|null, done?: () => boolean }[]} */
  const steps = [
    { title: 'Your castle', text: `You are ${me}. This is your castle at ${T.castle}, and every tile in your colour is your land. A castle can never be taken.`, el: () => tileEl(T.castle) },
    { title: 'Grain', text: 'Grain pays for your moves. Your castle and farms pay Grain at the end of every round, and upkeep takes some back.', el: () => $('#you') },
    { title: 'Pick a tile', text: `Tap ${T.tile}. A dot means you can claim it this round.`, el: () => tileEl(T.tile), done: () => ui.picked === T.tile || ui.option?.tile === T.tile },
    { title: 'Choose a move', text: 'Now press Claim. It costs 1 Grain, and an empty tile almost always falls to a claim.', el: () => /** @type {HTMLElement|null} */ ($('#tilecard')?.querySelector(`[data-opt="${T.optId}"]`) ?? null), done: () => ui.option?.id === T.optId },
    { title: 'End the round', text: 'Press End round. All four kings move at the same time, and nobody sees the other moves until the reveal.', el: () => $('#endround'), done: () => game.over || view().round > T.round },
    { title: took ? `${T.tile} is yours` : 'A clash', text: took ? `Your claim worked: ${T.tile} is in your colour now. More land means more Prestige when rounds ${andList(scoreRounds())} are scored.` : `Another king claimed ${T.tile} too, so nobody took it. That is the game: guess what the others will do.`, el: () => tileEl(T.tile) },
  ];
  if (guided) steps.push({ title: 'Your guide', text: 'Each round the guide suggests a move and says why. Press Use this move, or pick your own. You can turn it off any time.', el: () => $('#coach') });
  return steps;
}
function startTour() {
  const v = view();
  const castle = v.board.tiles.find((t) => t.owner === v.you.name && t.terrain === 'castle')?.tile;
  const c = coachMove(v);
  const claim = [c, ...optsOf(v, 'claim')].find((o) => o?.type === 'claim' && o.tile);
  if (!castle || !claim) return;
  tour = { at: 0, castle, tile: claim.tile, optId: claim.id, round: v.round };
  ui = fresh();
  render();
}
function endTour() {
  tour = null;
  store.set('fo-tour-done', '1');
  $('#tour').hidden = true;
}
/** Move on past every step the player has already done, then show the current one. Runs after each render. */
function syncTour() {
  if (!tour) return;
  const steps = tourSteps();
  while (tour.at < steps.length && steps[tour.at].done?.()) tour.at += 1;
  if (tour.at >= steps.length) { endTour(); return; }
  const s = steps[tour.at], last = tour.at === steps.length - 1;
  $('#tourstep').textContent = `Step ${tour.at + 1} of ${steps.length}`;
  $('#tourtitle').textContent = s.title;
  $('#tourtext').textContent = s.text;
  $('#tournext').hidden = !!s.done;
  $('#tournext').textContent = last ? 'Start playing' : 'Next';
  $('#tourskip').hidden = last;
  const box = $('#tour');
  box.hidden = !!document.querySelector('dialog[open]');
  if (!box.hidden) {
    const el = s.el();
    if (el && typeof el.scrollIntoView === 'function' && tourShown !== tour.at) { tourShown = tour.at; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    followTour();
  }
}
/** Keep the spotlight on its target while the page scrolls to it. */
function followTour() {
  placeTour();
  const raf = globalThis.requestAnimationFrame;
  if (typeof raf !== 'function') { for (const ms of [120, 400, 800]) setTimeout(placeTour, ms); return; }
  const until = Date.now() + 1200;
  const step = () => { placeTour(); if (Date.now() < until) raf(step); };
  raf(step);
}
let tourShown = -1;
/** Cut a hole in the shade around the current target and set the note beside it. */
function placeTour() {
  const box = $('#tour');
  if (!tour || box.hidden) return;
  const el = tourSteps()[tour.at]?.el();
  const W = globalThis.innerWidth, H = globalThis.innerHeight;
  if (!el || typeof el.getBoundingClientRect !== 'function' || typeof W !== 'number') return;
  const r = el.getBoundingClientRect(), pad = 6;
  const x0 = Math.max(0, r.left - pad), y0 = Math.max(0, r.top - pad), x1 = Math.min(W, r.right + pad), y1 = Math.min(H, r.bottom + pad);
  const set = (/** @type {HTMLElement} */ e, /** @type {number[]} */ [l, t, w, h]) => Object.assign(e.style, { left: `${l}px`, top: `${t}px`, width: `${Math.max(0, w)}px`, height: `${Math.max(0, h)}px` });
  const sh = /** @type {HTMLElement[]} */ ([...box.querySelectorAll('.shade')]);
  set(sh[0], [0, 0, W, y0]); set(sh[1], [0, y1, W, H - y1]); set(sh[2], [0, y0, x0, y1 - y0]); set(sh[3], [x1, y0, W - x1, y1 - y0]);
  set($('#tourring'), [x0, y0, x1 - x0, y1 - y0]);
  const b = $('#tourbubble'), bw = Math.min(360, W - 24), bh = b.offsetHeight || 160;
  const left = Math.min(Math.max(12, r.left + r.width / 2 - bw / 2), W - bw - 12);
  const top = H - y1 > bh + 20 ? y1 + 12 : y0 > bh + 20 ? y0 - bh - 12 : H - bh - 12;
  Object.assign(b.style, { left: `${left}px`, top: `${top}px`, width: `${bw}px` });
}
$('#tournext').addEventListener('click', () => { if (!tour) return; tour.at += 1; syncTour(); });
$('#tourskip').addEventListener('click', endTour);
$('#recap').addEventListener('close', syncTour);
window.addEventListener?.('resize', placeTour);
window.addEventListener?.('resize', () => { if (game) { fitBoard(); if (ui.picked) placeCard(ui.picked); } });
window.addEventListener?.('orientationchange', () => { if (game) setTimeout(fitBoard, 200); });
document.addEventListener('scroll', placeTour, { passive: true, capture: true });

// ---------- events ----------
document.addEventListener('click', (e) => {
  const el = /** @type {HTMLElement} */ (e.target).closest('button');
  if (!el || !game) {
    if (el?.dataset.close != null) el.closest('dialog')?.close();
    return;
  }
  const v = view(), d = el.dataset;
  if (d.close != null) { el.closest('dialog')?.close(); return; }
  if (el.id === 'endround') { endRound(); return; }
  if (el.id === 'suggest') {
    const o = game.suggest(v.options);
    if (o) { ui.type = o.type; ui.tile = null; ui.option = o; ui.suggested = true; }
    else { ui.type = 'harvest'; ui.option = optsOf(v, 'harvest')[0] ?? null; ui.suggested = !!ui.option; }
    render(); return;
  }
  if (el.id === 'results') { showEnd(); return; }
  if (el.id === 'coachuse' || d.coachuse != null) {
    const o = coachMove(v);
    if (o) { ui.type = o.type; ui.option = o; ui.tile = o.tile ?? null; ui.picked = o.tile ?? ui.picked; ui.suggested = false; }
    render(); return;
  }
  if (el.id === 'tourbtn') { startTour(); return; }
  if (el.id === 'coachoff') { guided = false; store.set('fo-guided', '0'); render(); return; }
  if (d.act) {
    const os = optsOf(v, d.act);
    ui.type = ui.type === d.act ? null : d.act; ui.tile = null;
    ui.option = ui.type && os.length === 1 ? os[0] : ui.option?.type === ui.type ? ui.option : null;
    ui.suggested = false;
  } else if (d.opt) {
    ui.option = v.options.find((o) => o.id === d.opt) ?? null; ui.suggested = false;
    if (ui.option) { ui.type = ui.option.type; ui.tile = ui.option.tile ?? null; }
  }
  else if (d.clear != null) { ui.tile = null; }
  else if (d.unpick != null) { ui.picked = null; ui.hover = null; }
  else if (d.dip) {
    // A signal set from a tile card: tap it again to take it back.
    const [sig, val, king] = d.dip.split(':');
    const same = ui.sig === sig && (sig === 'wedding' ? ui.wedding : ui.king) === king && (sig === 'wedding' || (sig === 'stance' ? ui.stance : ui.pact) === val);
    if (same) { ui.sig = 'none'; ui.king = null; ui.wedding = null; }
    else if (sig === 'wedding') { ui.sig = 'wedding'; ui.wedding = king; ui.king = null; }
    else { ui.sig = sig; ui.king = king; if (sig === 'stance') ui.stance = val; else ui.pact = val; }
  }
  else if (d.t) {
    focusTile = Number(d.i);
    ui.picked = ui.picked === d.t && !ui.option ? null : d.t; ui.hover = null;
    const legal = legalTiles(v);
    // Tapping a tile the picked action can't reach goes back to tile first: the card lists every move there.
    if (ui.type && !ui.option && !legal.has(d.t)) ui.type = null;
    if (legal.has(d.t)) {
      const here = optsOf(v, ui.type).filter((o) => o.tile === d.t);
      ui.tile = d.t;
      if (here.length === 1) ui.option = here[0];
      else if (!here.some((o) => o.id === ui.option?.id)) ui.option = null;
    }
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
  if (!t || !game || e.pointerType === 'touch' || ui.picked || ui.hover === t.dataset.t) return;
  ui.hover = t.dataset.t; renderTileCard(view());
});
// While a tile is picked its card does not follow the pointer, so leaving the board must not rebuild the card's buttons
// (a rebuild between moving to a move button and clicking it swallowed the first click).
$('#board').addEventListener('pointerleave', () => { if (!game || ui.hover == null) return; ui.hover = null; if (!ui.picked) renderTileCard(view()); });
$('#board').addEventListener('focusin', (e) => {
  const t = /** @type {HTMLElement} */ (e.target).closest('.tile');
  if (t && game) { ui.hover = t.dataset.t; if (!ui.picked) renderTileCard(view()); }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !game || !ui.picked || document.querySelector('dialog[open]')) return;
  if (/** @type {HTMLElement} */ (e.target)?.closest?.('#board')) return;
  ui.picked = null; ui.hover = null; render();
});
$('#board').addEventListener('keydown', (e) => {
  const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[e.key];
  if (e.key === 'Escape') { ui.tile = null; ui.option = null; ui.picked = null; render(); return; }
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
  openDlg('#rules');
});
$('#logbtn').addEventListener('click', () => {
  $('#logtext').innerHTML = rounds.length ? [...rounds].reverse().map((r) => `<h3>Round ${r.round}</h3><ul>${r.lines.map((l) => `<li>${esc(cap(l))}</li>`).join('')}</ul>`).join('') : '<p class="empty">No rounds played yet.</p>';
  openDlg('#log');
});
$('#newbtn').addEventListener('click', openStart);
$('#helpbtn').addEventListener('click', () => openHelp(0));
$('#helpprev').addEventListener('click', () => { helpAt -= 1; renderHelp(); });
$('#helpnext').addEventListener('click', () => { if (helpAt >= helpPages().length - 1) $('#help').close(); else { helpAt += 1; renderHelp(); } });
$('#iconsbtn').addEventListener('click', () => { renderIcons(); openDlg('#icons'); });
$('#recapnext').addEventListener('click', () => $('#recap').close());
$('#recap').addEventListener('close', () => {
  if (training?.done && !training.shown) { training.shown = true; showTrain(); return; }
  if (game?.over && !$('#end').open) showEnd();
});
// Closing the training sheet any way other than New match keeps playing this match as ordinary Quick.
$('#train').addEventListener('close', () => { if (training?.done) { training = null; coachCache = null; render(); } });
$('#trainkeep').addEventListener('click', () => $('#train').close());
$('#trainnew').addEventListener('click', () => { training = null; $('#train').close(); store.set('fo-ruleset', 'quick'); newGame('quick'); });
$('#start').addEventListener('cancel', (e) => { if (!game) e.preventDefault(); });
$('#savejson').addEventListener('click', async () => {
  if (!game) return;
  // Online, the record says who was who, so asking for it before guessing counts as skipping the guess.
  if (game.online && game.over && !(/** @type {any} */ (game)).reveal) await sendGuess(true);
  const json = JSON.stringify(game.record());
  /** @type {HTMLTextAreaElement} */ ($('#jsontext')).value = json;
  $('#jsonbox').hidden = false;
  // On claude.ai the page saves through the platform's downloads capability; anywhere else the text box is the way out.
  const w = /** @type {any} */ (window);
  const name = `frontier-outpost-${/** @type {any} */ (game).matchId ?? game.seed}.json`;
  if (!w.claude?.use) {
    // A plain web page (GitHub Pages or a local file): an ordinary browser download.
    try {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { /* the text box is still there */ }
    return;
  }
  Promise.resolve(w.claude.use('downloads'))
    .then((dl) => (dl ? dl.save({ filename: name, data: json }) : null))
    .catch(() => { /* declined or unavailable: the text box is still there */ });
});
$('#again').addEventListener('click', () => { $('#end').close(); openStart(); });

$('#key').innerHTML = [['castle', 'Castle'], ['farm', 'Farm'], ['mine', 'Mine'], ['royal-mine', 'Royal mine'], ['village', 'Village'], ['forest', 'Forest'], ['bridge', 'Bridge'], ['river', 'River'], ['throne', 'Throne'], ['fortify', 'Fortified'], ['bounty', 'Bounty'], ['lord', 'Foreign lord'], ['target', 'Lord attacks here']]
  .map(([i, l]) => `<li>${icon(i)}${l}</li>`).join('') + '<li>Plains: blank</li><li><button class="linkbtn" id="keymore" type="button">What do these mean?</button></li>';
$('#keymore').addEventListener('click', () => { renderIcons(); openDlg('#icons'); });

if (firstVisit()) {
  // The same as picking Training with the guide on in the start sheet.
  guided = true; store.set('fo-guided', '1'); store.set('fo-ruleset', 'quick');
  store.set('fo-tour-done', '1'); store.set('fo-help-seen-quick', '1');
  newGame('quick', true);
} else openStart();
if (collector.enabled && collector.pending()) collector.flush().catch(() => {});
