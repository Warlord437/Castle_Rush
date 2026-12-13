// Frontier Outpost match collector: a Google Apps Script web app, bound to a Google Sheet in your own account.
// Each shared match arrives as one frontier-outpost-upload/v1 envelope. It is added as one line to a monthly
// JSON Lines file (matches-YYYY-MM.jsonl) in the Drive folder "Frontier Outpost data", and as one summary row in
// the Sheet. A match ID that is already in the Sheet is ignored, so a page that sends twice does no harm.
// Setup steps: docs/COLLECTOR_SETUP.md.

var FOLDER_NAME = 'Frontier Outpost data';
var SHEET_NAME = 'matches';
var MAX_BYTES = 200000;
var HEADERS = ['receivedAt', 'matchId', 'playerId', 'ruleset', 'seed', 'rounds', 'humanSeat', 'humanPlace', 'winner', 'endReason', 'verified', 'participantCode', 'file'];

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
    return reply_('stored', true);
  } finally {
    lock.releaseLock();
  }
}

function doGet() { return reply_('collector is running', true); }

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
    human && human.verified ? 'yes' : 'no', (human && human.participantCode) || '', fileName];
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) { sh.appendRow(HEADERS); sh.setFrozenRows(1); }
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
  folder_();
  Logger.log('Ready. Now deploy this script as a web app.');
}
