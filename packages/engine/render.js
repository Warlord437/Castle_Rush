// Plain-text board for debugging and the README.
import { KIND } from './engine.js';
export function render(s) {
  const n = s.config.size, rows = [];
  for (let y = 0; y < n; y++) {
    let row = '';
    for (let x = 0; x < n; x++) {
      const t = y * n + x, o = s.owner[t];
      const k = s.kind[t] === KIND.castle ? 'C' : s.kind[t] === KIND.mine ? 'm' : s.kind[t] === KIND.farm ? 'f' : s.throne[t] ? 'T' : '.';
      const f = s.fortUntil[t] >= s.round ? '!' : ' ';
      row += (o < 0 ? ' ' : String(o)) + k + f;
    }
    rows.push(row);
  }
  const ps = s.players.map((p, i) => `${i}:${p.label} grain ${p.grain} gold ${p.gold} vp ${p.vp}`).join(' | ');
  return `round ${s.round}\n${rows.join('\n')}\n${ps}`;
}
