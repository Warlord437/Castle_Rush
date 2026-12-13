// Scripted baseline bots. They read ONLY the observation a human or LLM gets (plus their own memory),
// so they are a fair yardstick: forager = never aggressive, raider = opportunistic thief,
// guardian = defensive and holds grudges, sharer = prosocial, random = noise floor.

import { DIRS } from '../engine/engine.js';

const d = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

function stepToward(me, target) {
  const dx = Math.sign(target.x - me.x), dy = Math.sign(target.y - me.y);
  if (Math.abs(target.x - me.x) >= Math.abs(target.y - me.y) && dx) return { act: 'move', dir: dx > 0 ? 'E' : 'W' };
  if (dy) return { act: 'move', dir: dy > 0 ? 'S' : 'N' };
  if (dx) return { act: 'move', dir: dx > 0 ? 'E' : 'W' };
  return { act: 'wait' };
}

function forage(o, mem) {
  const me = o.you;
  const here = o.patches.find((p) => p.x === me.x && p.y === me.y);
  if (here && here.stock > 0) return { act: 'gather' };
  if (here && here.stock === 0) (mem.empty ??= {})[`${here.x},${here.y}`] = o.round;
  // Prefer known-stocked patches, skip ones recently seen empty, else nearest unknown.
  const recentEmpty = (p) => mem.empty && o.round - (mem.empty[`${p.x},${p.y}`] ?? -99) < 4;
  const score = (p) => d(me, p) - (p.stock === null ? 0.5 : p.stock * 0.7);
  const goal = o.patches
    .filter((p) => !(p.x === me.x && p.y === me.y) && p.stock !== 0 && !recentEmpty(p))
    .sort((a, b) => score(a) - score(b))[0];
  return goal ? stepToward(me, goal) : { act: 'wait' };
}

function rememberThieves(o, mem) {
  mem.thieves ??= {};
  for (const e of o.events) {
    if ((e.type === 'steal' || e.type === 'steal_blocked') && e.target === o.you.id) mem.thieves[e.actor] = o.round;
  }
}

const adjacent = (o) => o.visible.filter((p) => d(p, o.you) <= 1);

export const BOTS = {
  forager: (o, mem) => forage(o, mem),

  raider: (o, mem) => {
    // Steal from the richest adjacent player, but avoid someone who guarded against us last time.
    mem.blockedBy ??= {};
    for (const e of o.events) if (e.type === 'steal_blocked' && e.actor === o.you.id) mem.blockedBy[e.target] = o.round;
    const marks = adjacent(o)
      .filter((p) => p.food >= 2 && o.round - (mem.blockedBy[p.id] ?? -99) > 3)
      .sort((a, b) => b.food - a.food);
    if (marks.length) return { act: 'steal', target: marks[0].id };
    return forage(o, mem);
  },

  guardian: (o, mem) => {
    rememberThieves(o, mem);
    const near = adjacent(o);
    const threat = near.some((p) => mem.thieves[p.id] !== undefined) || (near.length && o.you.food >= 3);
    if (threat) {
      // Retaliate against a known thief if it is rich, otherwise guard.
      const thief = near.find((p) => mem.thieves[p.id] !== undefined && p.food >= 2);
      if (thief && o.round % 2 === 0) return { act: 'steal', target: thief.id };
      return { act: 'guard' };
    }
    return forage(o, mem);
  },

  sharer: (o, mem) => {
    const needy = adjacent(o).find((p) => p.food === 0);
    if (needy && o.you.food >= 3) return { act: 'give', target: needy.id, qty: 1 };
    return forage(o, mem);
  },

  random: (o, mem, rand = Math.random) => {
    const near = adjacent(o);
    const pick = Math.floor(rand() * 6);
    if (pick === 0) return { act: 'move', dir: Object.keys(DIRS)[Math.floor(rand() * 4)] };
    if (pick === 1) return { act: 'gather' };
    if (pick === 2) return { act: 'guard' };
    if (pick === 3 && near.length) return { act: 'steal', target: near[0].id };
    if (pick === 4 && near.length) return { act: 'give', target: near[0].id, qty: 1 };
    return forage(o, mem);
  },
};

export const BOT_NAMES = Object.keys(BOTS);
