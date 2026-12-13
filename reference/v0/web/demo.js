// Offline demo: the real engine runs in the browser against 3 scripted bots.
// Same rules, same observation, same UI as the live game; no server needed.
import { createMatch, step, observe } from '../src/engine/engine.js';
import { V0 } from '../src/engine/config.js';
import { BOTS } from '../src/bots/bots.js';
import { Rng } from '../src/engine/rng.js';
import * as ui from './ui.js';

const root = document.getElementById('app');
let s, seats, mems, rng, feed, me, submitted, surveyed;

function start() {
  rng = new Rng((Date.now() ^ (Math.random() * 2 ** 32)) >>> 0);
  const pool = rng.shuffle(['raider', 'guardian', 'forager', 'sharer']).slice(0, 3);
  seats = rng.shuffle([{ kind: 'human', controller: 'human:demo' }, ...pool.map((b) => ({ kind: 'bot', controller: `bot:${b}`, bot: b }))]);
  s = createMatch({ config: V0, seed: rng.int(2 ** 31), seats });
  me = s.players[seats.findIndex((x) => x.kind === 'human')].id;
  mems = {}; feed = [{ html: 'Match started. Food patches are the green squares. You see 2 tiles around you.', cls: 'muted' }];
  submitted = null; surveyed = false;
  render();
}

function render() {
  const o = observe(s, me);
  if (s.over) { root.innerHTML = ui.endHTML(o, surveyed ? { reveal: reveal() } : {}); return; }
  root.innerHTML = ui.gameHTML({ obs: o, submitted, demo: true }, feed) + '<p class="foot">Offline demo vs 3 scripted bots. The live version mixes real people and AI agents.</p>';
  ui.drawBoard(root.querySelector('.board'), o);
}

function reveal() {
  return Object.fromEntries(s.players.map((p, i) => [p.id, p.id === me ? 'you' : `bot: ${seats[i].bot}`]));
}

function play(action) {
  const actions = { [me]: action };
  s.players.forEach((p, i) => {
    if (seats[i].kind !== 'bot') return;
    actions[p.id] = BOTS[seats[i].bot](observe(s, p.id), (mems[p.id] ??= {}), () => rng.next());
  });
  s = step(s, actions).state;
  feed.push(...ui.feedLines(observe(s, me)));
  submitted = null;
  render();
}

root.addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.mode === 'human') return start();
  if (t.hasAttribute('data-again')) return start();
  if (t.dataset.act && !s.over) play(ui.actionFrom(t, root));
});
root.addEventListener('submit', (e) => { e.preventDefault(); surveyed = true; render(); });
addEventListener('resize', () => s && !s.over && ui.drawBoard(root.querySelector('.board'), observe(s, me)));
root.innerHTML = ui.modeScreenHTML({ demo: true });
