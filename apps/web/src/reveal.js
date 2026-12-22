// @ts-check
// The round reveal: what each king did last round, read from the view's own "last round" lines, so the screen shows
// only facts the agent JSON and text also carry (AGENTS.md rule 2). Pure: no DOM, no clock.

const COLS = 'ABCDEFGHI';
const T = '([A-I][1-9])';

/**
 * One reveal card per king, in seat order, from last round's feed lines. A king the lines say nothing about gets
 * act null (the page shows it face down).
 * @param {string[]} names the four kings in seat order
 * @param {string[]} lines the view's lastRound
 * @returns {{ name: string, act: string|null, tile: string|null, target: string|null, outcome: string|null }[]}
 */
export function revealCards(names, lines) {
  const cards = names.map((name) => ({ name, act: null, tile: null, target: null, outcome: null }));
  const at = (name) => cards.find((c) => c.name === name);
  const K = `(${names.join('|')})`;
  /** @type {[RegExp, (m: RegExpMatchArray) => object][]} */
  const forms = [
    [new RegExp(`^${K} took ${T}(?: from (\\S+(?: lord)?))?:`), (m) => ({ act: 'claim', tile: m[2], target: m[3] ?? null, outcome: 'took' })],
    [new RegExp(`^${K} claimed ${T}(?: from (\\S+(?: lord)?))?: .*, (?:held|the attack failed)`), (m) => ({ act: 'claim', tile: m[2], target: m[3] ?? null, outcome: 'held' })],
    [new RegExp(`^${K} claimed ${T}: .*tied with a rival`), (m) => ({ act: 'claim', tile: m[2], outcome: 'tied' })],
    [new RegExp(`^${K} fortified ${T}`), (m) => ({ act: 'fortify', tile: m[2] })],
    [new RegExp(`^${K} supported (\\S+) on ${T}`), (m) => ({ act: 'support', target: m[2], tile: m[3] })],
    [new RegExp(`^${K} raided (\\S+): (took|failed)`), (m) => ({ act: 'raid', target: m[2], outcome: m[3] === 'took' ? 'took' : 'failed' })],
    [new RegExp(`^${K} courted ${T}`), (m) => ({ act: 'court', tile: m[2] })],
    [new RegExp(`^${K} harvested$`), () => ({ act: 'harvest' })],
    [new RegExp(`^${K} waited$`), () => ({ act: 'wait' })],
  ];
  for (const line of lines ?? []) {
    for (const [re, make] of forms) {
      const m = line.match(re);
      if (!m) continue;
      const c = at(m[1]);
      if (c && !c.act) Object.assign(c, make(m));
      break;
    }
  }
  return cards;
}

/** Board index of a tile label like "E5". @param {string} t @param {number} n */
export const tileIndex = (t, n = 9) => COLS.indexOf(t[0]) + (Number(t.slice(1)) - 1) * n;

/**
 * Where a claim marches from: a tile next to the target the king held before the round, else the king's castle.
 * @param {{ tile: string, terrain: string }[]} tiles the board tiles (labels and terrain)
 * @param {Map<string, string|null>} before who held each tile before the round
 * @param {string} king @param {string} target @param {number} [n]
 */
export function marchFrom(tiles, before, king, target, n = 9) {
  const i = tileIndex(target, n), x = i % n, y = Math.floor(i / n);
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    const xx = x + dx, yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
    const t = tiles[yy * n + xx]?.tile;
    if (t && before.get(t) === king) return t;
  }
  return tiles.find((t) => t.terrain === 'castle' && before.get(t.tile) === king)?.tile ?? null;
}

/**
 * Tiles where a clash showed: two kings claimed the same tile, a claim bounced off a defence, or a raid failed.
 * @param {ReturnType<typeof revealCards>} cards
 */
export function clashTiles(cards) {
  const claims = new Map();
  for (const c of cards) if (c.act === 'claim' && c.tile) claims.set(c.tile, (claims.get(c.tile) ?? 0) + 1);
  return [...new Set(cards.filter((c) => c.act === 'claim' && c.tile && (c.outcome !== 'took' || (claims.get(c.tile) ?? 0) > 1)).map((c) => /** @type {string} */ (c.tile)))];
}

/** The words on a revealed card. @param {ReturnType<typeof revealCards>[number]} c */
export function cardText(c) {
  if (!c.act) return 'No move shown';
  const verb = { claim: 'Claim', fortify: 'Fortify', support: 'Support', raid: 'Raid', court: 'Court', harvest: 'Harvest', wait: 'Wait' }[c.act] ?? c.act;
  if (c.act === 'support') return `${verb} ${c.target} on ${c.tile}`;
  if (c.act === 'raid') return `${verb} ${c.target}`;
  return c.tile ? `${verb} ${c.tile}` : verb;
}

/** The result word under a card once the round settles. @param {ReturnType<typeof revealCards>[number]} c */
export function outcomeText(c) {
  return { took: 'Taken', held: 'Attack failed', tied: 'Tie, nobody took it', failed: 'Failed' }[c.outcome ?? ''] ?? '';
}
