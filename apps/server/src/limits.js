// @ts-check
// Simple in-memory limits (P2.12): fixed-window counters, and holds for calls that stay open (long-polls).
export class Limits {
  /** @param {{ now: () => number }} o */
  constructor({ now }) {
    this.now = now;
    /** @type {Map<string, { n: number, until: number }>} */ this.windows = new Map();
    /** @type {Map<string, number>} */ this.holds = new Map();
    this.sweptAt = 0;
  }

  /**
   * Count one use of `key`. Returns false once `max` uses fall in the current window of `ms`.
   * With hold, `key` counts open calls instead; give each back with release().
   * @param {string} key @param {number} max @param {number} ms @param {boolean} [hold]
   */
  take(key, max, ms, hold = false) {
    if (hold) {
      const n = this.holds.get(key) ?? 0;
      if (n >= max) return false;
      this.holds.set(key, n + 1);
      return true;
    }
    const t = this.now();
    if (t - this.sweptAt > 60e3) { for (const [k, w] of this.windows) if (w.until <= t) this.windows.delete(k); this.sweptAt = t; }
    const w = this.windows.get(key);
    if (!w || w.until <= t) { this.windows.set(key, { n: 1, until: t + ms }); return true; }
    if (w.n >= max) return false;
    w.n++;
    return true;
  }

  /** @param {string} key */
  release(key) {
    const n = (this.holds.get(key) ?? 1) - 1;
    if (n <= 0) this.holds.delete(key); else this.holds.set(key, n);
  }
}
