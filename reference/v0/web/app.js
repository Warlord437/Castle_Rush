// Live client: talks to server/server.js. Humans use the same /api/act endpoint as agents.
import * as ui from './ui.js';

const root = document.getElementById('app');
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let token = store.get('fo.token');
let mode = store.get('fo.mode');
let view = null, feed = [], seenRound = null, stream = null, surveyed = false;

const post = (path, body) => fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  .then(async (r) => ({ status: r.status, body: await r.json() }));

async function join(m) {
  const { status, body } = await post('/api/join', { mode: m, token });
  if (status === 409 && body.error === 'mode_locked') { mode = body.mode; store.set('fo.mode', mode); return showModes(); }
  if (status !== 200) { root.innerHTML = `<p class="bad">${body.error ?? 'Could not join'}</p>`; return; }
  token = body.token; mode = m; store.set('fo.token', token); store.set('fo.mode', mode);
  feed = []; seenRound = null; surveyed = false;
  connect();
}

function connect() {
  stream?.close();
  stream = new EventSource(`/api/stream?token=${token}`);
  stream.addEventListener('state', (e) => { view = JSON.parse(e.data); render(); });
}

function showModes() { root.innerHTML = ui.modeScreenHTML({ demo: false, locked: mode }); }

function render() {
  if (!view) return;
  const o = view.obs;
  if (o && o.round !== seenRound) { feed.push(...ui.feedLines(o)); seenRound = o.round; }
  if (view.status === 'lobby') { root.innerHTML = ui.lobbyHTML(view); return; }
  if (mode === 'agent') {
    root.innerHTML = ui.agentHTML(view, token, location.origin) + (view.status === 'over' ? ui.endHTML(o, { reveal: {} }) : '');
    return;
  }
  if (view.status === 'playing') {
    const say = root.querySelector('.say');
    const draft = say?.value ?? '';
    const focused = document.activeElement === say;
    root.innerHTML = ui.gameHTML(view, feed);
    ui.drawBoard(root.querySelector('.board'), o);
    const ns = root.querySelector('.say');
    ns.value = draft; if (focused) ns.focus();
    return;
  }
  if (view.status === 'over') root.innerHTML = surveyed ? ui.endHTML(o, { reveal: {} }) : ui.endHTML(o);
}

root.addEventListener('click', async (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.mode) return join(t.dataset.mode);
  if (t.dataset.go) return join(t.dataset.go);
  if (t.hasAttribute('data-again')) return join(mode);
  if (t.dataset.act && view?.status === 'playing') {
    const action = ui.actionFrom(t, root);
    const { status } = await post('/api/act', { token, action });
    if (status === 200) { view.submitted = action; if (action.say) root.querySelector('.say').value = ''; render(); }
  }
});

root.addEventListener('submit', async (e) => {
  e.preventDefault();
  await post('/api/survey', { token, answers: ui.surveyAnswers(e.target) });
  surveyed = true; render();
});

setInterval(() => ui.tickTimers(root), 250);
addEventListener('resize', () => view?.obs && view.status === 'playing' && mode === 'human' && ui.drawBoard(root.querySelector('.board'), view.obs));
showModes();
