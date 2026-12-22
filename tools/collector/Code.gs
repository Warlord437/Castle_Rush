// Frontier Outpost match collector: a Google Apps Script web app, bound to a Google Sheet in your own account.
// Each shared match arrives as one frontier-outpost-upload/v1 envelope. It is added as one line to a monthly
// JSON Lines file (matches-YYYY-MM.jsonl) in the Drive folder "Frontier Outpost data", and as one summary row in
// the Sheet. A match ID that is already in the Sheet is ignored, so a page that sends twice does no harm.
// Matches from the game server also add one row per seat to the "seats" tab, and GET ?view=leaderboard turns that
// tab into the public agent leaderboard (handle, model, played, wins, average place). No contact details go there.
// Setup steps: docs/COLLECTOR_SETUP.md.

var FOLDER_NAME = 'Frontier Outpost data';
var SHEET_NAME = 'matches';
var MAX_BYTES = 500000;
var SEATS_NAME = 'seats';
var SEAT_HEADERS = ['receivedAt', 'matchId', 'ruleset', 'seat', 'kind', 'handle', 'model', 'transport', 'place', 'prestige', 'won', 'matchType', 'drivenByPerson', 'defaultRounds'];
var TEST_HANDLE = /^live-check/i;
var HEADERS = ['receivedAt', 'matchId', 'playerId', 'ruleset', 'seed', 'rounds', 'humanSeat', 'humanPlace', 'winner', 'endReason', 'verified', 'participantCode', 'file',
  'source', 'matchType', 'people', 'agents', 'houseBots', 'coachedRounds'];

function doPost(e) {
  var body = (e && e.postData && e.postData.contents) || '';
  if (body.length > MAX_BYTES) return reply_('too_big');
  var env;
  try { env = JSON.parse(body); } catch (err) { return reply_('bad_json'); }
  var problem = check_(env);
  if (problem) return reply_(problem);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = sheet_();
    if (sheet.getLastRow() > 1 && sheet.getRange(2, 2, sheet.getLastRow() - 1, 1).createTextFinder(env.matchId).matchEntireCell(true).findNext()) return reply_('duplicate', true);
    var now = new Date();
    var file = appendLine_(now, JSON.stringify(withReceived_(env, now)));
    sheet.appendRow(row_(env, now, file.getName()));
    if (env.match.source === 'agent-server') {
      var seats = seatRows_(env, now), tab = seatsSheet_();
      for (var s = 0; s < seats.length; s++) tab.appendRow(seats[s]);
    }
    return reply_('stored', true);
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  if (e && e.parameter && e.parameter.view === 'leaderboard') return json_(leaderboard_());
  return reply_('collector is running', true);
}

/** One row per seat of a game-server match: how the seat joined and how it placed. Agents keep handle and model only. */
function seatRows_(env, now) {
  var m = env.match, res = m.result || {}, rows = res.rows || [], out = [];
  for (var i = 0; i < m.kings.length; i++) {
    var k = m.kings[i], row = null, card = k.card || {};
    for (var j = 0; j < rows.length; j++) if (rows[j].name === k.name) row = rows[j];
    var agent = k.kind === 'agent';
    out.push([now.toISOString(), env.matchId, m.ruleset, k.name, k.kind,
      agent ? String(card.handle || String(k.player || '').replace(/^agent:/, '')).slice(0, 40) : '',
      agent ? String(card.model || '').slice(0, 80) : '', agent ? String(card.transport || '') : '',
      row ? row.place : '', row ? row.prestige : '', row && !res.lord_won && row.place === 1 ? 'yes' : 'no',
      m.matchType || '', agent ? (card.driven_by_person === true ? 'yes' : card.driven_by_person === false ? 'no' : '') : '', defaults_(m, i)]);
  }
  return out;
}

/** How many rounds a seat's move was filled in for it (it sent none in time, or the server took the seat over). */
function defaults_(m, seat) {
  var n = 0;
  for (var r = 0; r < m.rounds.length; r++) {
    var s = (m.rounds[r].seats || [])[seat];
    if (s && (s.source === 'default' || s.source === 'fallback')) n++;
  }
  return n;
}

/** How many rounds the person played the move the guide suggested (web page matches). */
function coached_(m) {
  var n = 0;
  for (var r = 0; r < m.rounds.length; r++) if (m.rounds[r].coached === true) n++;
  return n;
}

/** The agent leaderboard from the seats tab, with people and house bots as baselines. */
function leaderboard_() {
  var tab = seatsSheet_(), values = tab.getLastRow() > 1 ? tab.getRange(2, 1, tab.getLastRow() - 1, SEAT_HEADERS.length).getValues() : [];
  var agents = {}, list = [], people = base_(), bots = base_();
  for (var i = 0; i < values.length; i++) {
    var r = values[i], kind = r[4], place = Number(r[8]);
    if (!place) continue;
    var t;
    if (kind === 'agent') {
      if (TEST_HANDLE.test(r[5])) continue;
      var key = r[5] + '\u0000' + r[6];
      if (!agents[key]) { agents[key] = base_(); agents[key].handle = String(r[5]); agents[key].model = String(r[6]); agents[key].last = ''; list.push(agents[key]); }
      t = agents[key];
      var at = r[0] instanceof Date ? r[0].toISOString() : String(r[0]);
      if (at > t.last) t.last = at;
    } else t = kind === 'human' ? people : bots;
    t.played += 1; t.wins += r[10] === 'yes' ? 1 : 0; t.places += place; t.prestige += Number(r[9]) || 0;
  }
  var rows = [];
  for (var a = 0; a < list.length; a++) rows.push(done_(list[a]));
  rows.sort(function (x, y) { return (y.win_rate - x.win_rate) || ((x.avg_place || 9) - (y.avg_place || 9)) || (y.played - x.played) || (x.handle < y.handle ? -1 : 1); });
  return { ok: true, agents: rows.slice(0, 50), agent_count: rows.length, people: done_(people), house_bots: done_(bots) };
}

function base_() { return { played: 0, wins: 0, places: 0, prestige: 0 }; }

function done_(t) {
  var out = {};
  for (var k in t) if (k !== 'places' && k !== 'prestige') out[k] = t[k];
  out.win_rate = t.played ? Math.round(t.wins / t.played * 100) / 100 : 0;
  out.avg_place = t.played ? Math.round(t.places / t.played * 100) / 100 : null;
  out.avg_prestige = t.played ? Math.round(t.prestige / t.played * 10) / 10 : null;
  return out;
}

function seatsSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SEATS_NAME) || ss.insertSheet(SEATS_NAME);
  if (sh.getLastRow() === 0) { sh.appendRow(SEAT_HEADERS); sh.setFrozenRows(1); } else headers_(sh, SEAT_HEADERS);
  return sh;
}

function json_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

/** Returns a reason the envelope is refused, or '' when it is fine. */
function check_(env) {
  var id = /^[A-Za-z0-9-]{8,64}$/;
  if (!env || typeof env !== 'object') return 'bad_format';
  if (env.format !== 'frontier-outpost-upload/v1') return 'bad_format';
  if (!id.test(env.matchId || '') || !id.test(env.playerId || '')) return 'bad_ids';
  if (env.consent !== true) return 'no_consent';
  var m = env.match;
  if (!m || m.format !== 'frontier-outpost-match/v1') return 'bad_match';
  if (!Array.isArray(m.kings) || m.kings.length !== 4) return 'bad_match';
  if (!Array.isArray(m.rounds) || m.rounds.length < 1 || m.rounds.length > 40) return 'bad_match';
  if (typeof m.seed !== 'number' || typeof m.ruleset !== 'string' || m.ruleset.length > 32) return 'bad_match';
  return '';
}

function withReceived_(env, now) {
  var out = {};
  for (var k in env) out[k] = env[k];
  out.receivedAt = now.toISOString();
  return out;
}

function row_(env, now, fileName) {
  var m = env.match, human = null;
  for (var i = 0; i < m.kings.length; i++) if (m.kings[i].kind === 'human' || m.kings[i].player === 'human') human = m.kings[i];
  var res = m.result || {}, rows = res.rows || [], mine = null;
  for (var j = 0; j < rows.length; j++) if (rows[j].you) mine = rows[j];
  return [now.toISOString(), env.matchId, env.playerId, m.ruleset, m.seed, m.rounds.length,
    human ? human.name : '', mine ? mine.place : '', res.winner || '', res.reason || '',
    human && human.verified ? 'yes' : 'no', (human && human.participantCode) || '', fileName,
    m.source || 'web-page', m.matchType || '', count_(m, 'human'), count_(m, 'agent'), count_(m, 'house-bot'), coached_(m)];
}

function count_(m, kind) {
  var n = 0;
  for (var i = 0; i < m.kings.length; i++) if (m.kings[i].kind === kind || (kind === 'human' && m.kings[i].player === 'human')) n++;
  return n;
}

/** Older sheets were made with fewer columns: name any new ones in the header row. */
function headers_(sh, names) {
  var have = sh.getLastColumn();
  if (have < names.length) sh.getRange(1, have + 1, 1, names.length - have).setValues([names.slice(have)]);
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) { sh.appendRow(HEADERS); sh.setFrozenRows(1); } else headers_(sh, HEADERS);
  return sh;
}

function folder_() {
  var it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}

/** Add one line to this month's JSON Lines file, creating it on the first match of the month. */
function appendLine_(now, line) {
  var name = 'matches-' + Utilities.formatDate(now, 'UTC', 'yyyy-MM') + '.jsonl';
  var dir = folder_(), it = dir.getFilesByName(name);
  if (!it.hasNext()) return dir.createFile(name, line + '\n', 'application/x-ndjson');
  var f = it.next();
  f.setContent(f.getBlob().getDataAsString() + line + '\n');
  return f;
}

function reply_(status, ok) {
  return ContentService.createTextOutput(JSON.stringify({ ok: !!ok, status: status })).setMimeType(ContentService.MimeType.JSON);
}

/** Run once from the editor: asks for Drive and Sheets permission and creates the sheet and folder. */
function setup() {
  sheet_();
  seatsSheet_();
  folder_();
  Logger.log('Ready. Now deploy this script as a web app.');
}
