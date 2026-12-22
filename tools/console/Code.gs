// Frontier Outpost data console: a private Apps Script web app in your own Google account.
// It reads the collector's Sheet ("Frontier Outpost matches": matches and seats tabs) and the monthly match files in
// the Drive folder "Frontier Outpost data", and shows them on one page. It only reads: its scopes are read-only, and
// it is deployed with access "Only myself", so Google asks you to sign in and turns everyone else away.
// No data and no IDs live in this file; it finds your Sheet and folder by name. Setup steps: docs/CONSOLE_SETUP.md.

var SHEET_FILE = 'Frontier Outpost matches';
var FOLDER_NAME = 'Frontier Outpost data';
var TABS = ['matches', 'seats'];
var CHAT_LIMIT = 300;
var FILES_TO_READ = 2;

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Console').setTitle('Frontier Outpost data console')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Everything the page shows, read fresh on each call. The page calls this through google.script.run. */
function data() {
  var out = { generatedAt: new Date().toISOString(), sheetUrl: '', matches: [], seats: [], chat: [], notes: [] };
  var ss = spreadsheet_();
  if (!ss) out.notes.push('No Sheet named "' + SHEET_FILE + '" was found in your Drive.');
  else {
    out.sheetUrl = ss.getUrl();
    for (var t = 0; t < TABS.length; t++) {
      var sh = ss.getSheetByName(TABS[t]);
      if (!sh) { out.notes.push('The ' + TABS[t] + ' tab does not exist yet.'); continue; }
      out[TABS[t]] = rows_(sh.getDataRange().getValues());
    }
  }
  try { out.chat = chat_(); } catch (err) { out.notes.push('Could not read the match files: ' + String(err && err.message || err)); }
  return out;
}

/** The Sheet named SHEET_FILE, or the one whose ID is in the script property SHEET_ID if you set it. */
function spreadsheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var it = DriveApp.getFilesByName(SHEET_FILE);
  while (it.hasNext()) {
    var f = it.next();
    if (f.getMimeType() === MimeType.GOOGLE_SHEETS) return SpreadsheetApp.openById(f.getId());
  }
  return null;
}

/** A tab's values as objects keyed by its header row. Dates become ISO text; empty rows are dropped. */
function rows_(values) {
  if (!values.length) return [];
  var head = values[0].map(String), out = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r], obj = {}, any = false;
    for (var c = 0; c < head.length; c++) {
      var v = row[c];
      if (v instanceof Date) v = v.toISOString();
      else if (v === null || v === undefined) v = '';
      if (v !== '') any = true;
      obj[head[c]] = v;
    }
    if (any) out.push(obj);
  }
  return out;
}

/** Chat and reasoning lines from game server matches in the newest monthly files, newest first. */
function chat_() {
  var it = DriveApp.getFoldersByName(FOLDER_NAME);
  if (!it.hasNext()) return [];
  var files = it.next().getFiles(), list = [];
  while (files.hasNext()) {
    var f = files.next();
    if (/^matches-\d{4}-\d{2}\.jsonl$/.test(f.getName())) list.push(f);
  }
  list.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; });
  var out = [];
  for (var i = 0; i < list.length && i < FILES_TO_READ; i++) {
    var lines = list[i].getBlob().getDataAsString().split('\n');
    for (var l = 0; l < lines.length; l++) {
      if (!lines[l]) continue;
      var env;
      try { env = JSON.parse(lines[l]); } catch (err) { continue; }
      linesOf_(env, out);
    }
  }
  out.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : b.round - a.round; });
  return out.slice(0, CHAT_LIMIT);
}

function linesOf_(env, out) {
  var m = env && env.match;
  if (!m || m.source !== 'agent-server' || !Array.isArray(m.rounds) || !Array.isArray(m.kings)) return;
  for (var r = 0; r < m.rounds.length; r++) {
    var seats = m.rounds[r].seats || [];
    for (var s = 0; s < seats.length; s++) {
      var x = seats[s] || {};
      if (!x.chat && !x.reasoning) continue;
      var k = m.kings[s] || {}, card = k.card || {};
      out.push({ at: String(env.receivedAt || ''), matchId: String(env.matchId || ''), matchType: String(m.matchType || ''),
        round: Number(m.rounds[r].round) || r + 1, seat: String(k.name || ''), kind: String(k.kind || ''),
        agent: k.kind === 'agent' ? String(card.handle || String(k.player || '').replace(/^agent:/, '')) : '',
        model: k.kind === 'agent' ? String(card.model || '') : '',
        chat: String(x.chat || ''), reasoning: String(x.reasoning || ''), latencyMs: typeof x.latencyMs === 'number' ? x.latencyMs : null });
    }
  }
}
