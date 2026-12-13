// @ts-check
// Canonical state hash. Pure: no IO, no clock, no randomness, same result in Node and the browser.
// The config is hashed separately (configHash) so a state hash names the game state, and a replay
// checks both: same rules (configHash) and same state every round (stateHash).

/**
 * Canonical JSON: object keys sorted, typed arrays as plain arrays, undefined dropped (as JSON does),
 * -0 written as 0, non-finite numbers as strings so they cannot collide with null.
 * @param {unknown} v
 * @returns {string}
 */
export function canonical(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return Number.isFinite(v) ? (Object.is(v, -0) ? '0' : String(v)) : JSON.stringify(String(v));
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'bigint') return JSON.stringify(`${v}n`);
  if (ArrayBuffer.isView(v)) return `[${Array.from(/** @type {ArrayLike<number>} */ (/** @type {unknown} */ (v)), canonical).join(',')}]`;
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (typeof v === 'object') {
    const o = /** @type {Record<string, unknown>} */ (v);
    const keys = Object.keys(o).filter((k) => o[k] !== undefined && typeof o[k] !== 'function').sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(',')}}`;
  }
  throw new TypeError(`cannot hash a ${typeof v}`);
}

/**
 * 64-bit FNV-1a over the UTF-16 code units of a string, as 16 hex digits (two 32-bit lanes).
 * Not a cryptographic hash: it detects divergence. The server's log hash chain uses SHA-256.
 * @param {string} str
 */
export function fnv1a64(str) {
  // 64-bit FNV offset basis 0xcbf29ce484222325, prime 0x100000001b3, done in 16-bit limbs.
  let h0 = 0x2325, h1 = 0x8422, h2 = 0x9ce4, h3 = 0xcbf2;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    for (const byte of [c & 0xff, c >>> 8]) {
      h0 ^= byte;
      // multiply by 0x0000_0100_0000_01b3
      const t0 = h0 * 0x1b3, t1 = h1 * 0x1b3, t2 = h2 * 0x1b3, t3 = h3 * 0x1b3;
      const n2 = t2 + (h0 << 8), n3 = t3 + (h1 << 8);
      h0 = t0 & 0xffff;
      const c1 = t1 + (t0 >>> 16); h1 = c1 & 0xffff;
      const c2 = n2 + (c1 >>> 16); h2 = c2 & 0xffff;
      h3 = (n3 + (c2 >>> 16)) & 0xffff;
    }
  }
  return [h3, h2, h1, h0].map((x) => x.toString(16).padStart(4, '0')).join('');
}

/** @param {{ config?: unknown } & Record<string, unknown>} state */
export function stateHash(state) {
  const { config: _config, ...rest } = state;
  return fnv1a64(canonical(rest));
}

/** @param {unknown} config */
export const configHash = (config) => fnv1a64(canonical(config));
