import { tileOf } from '/home/claude/frontier/sim-kingdom/engine_v1.js';
export function parseKing(k) { if (Number.isInteger(k)) return k; const m = /^K?([1-4])$/i.exec(String(k ?? '')); return m ? +m[1] - 1 : NaN; }
function parseTile(t) { if (Number.isInteger(t)) return t; const m = /^([A-Ia-i])([1-9])$/.exec(String(t ?? '').trim()); return m ? tileOf(m[1].toUpperCase() + m[2]) : NaN; }

// Convert the agent JSON into the engine's action shape. Returns {act, notes[]}.
export function toEngine(raw) {
  const notes = [];
  const a = raw.action ?? raw;
  const type = String(a.type ?? a.act ?? 'wait').toLowerCase();
  const act = { act: type };
  if (a.tile != null) { act.tile = parseTile(a.tile); if (Number.isNaN(act.tile)) notes.push(`harness: bad tile "${a.tile}"`); }
  if (a.king != null) { act.king = parseKing(a.king); if (Number.isNaN(act.king)) notes.push(`harness: bad king "${a.king}"`); }
  if (a.mercs) act.mercs = true;
  const sig = raw.signal;
  if (sig) {
    const st = String(sig.type ?? '').toLowerCase();
    if (st === 'pact') act.signal = { type: 'pact', king: parseKing(sig.king ?? sig.to), pact: String(sig.pact ?? sig.kind ?? 'NON_AGGRESSION').toUpperCase().replace(/[- ]/g, '_').replace('NONAGGRESSION', 'NON_AGGRESSION') };
    else if (st === 'stance') act.signal = { type: 'stance', king: parseKing(sig.king ?? sig.to), stance: String(sig.stance).toLowerCase() };
    else notes.push(`signal ${st} recorded (cosmetic: pings/gestures have no game effect and bots do not read them)`);
  }
  const acc = [];
  for (const r of raw.responses ?? []) if (r.accept) { const id = parseInt(String(r.offer).replace(/^o/, ''), 10); if (Number.isInteger(id)) acc.push(id); }
  if (acc.length) act.accept = acc;
  return { act, notes };
}

