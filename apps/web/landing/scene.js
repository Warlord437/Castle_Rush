// @ts-nocheck
// The intro page's 3D kingdom: the real 9 by 9 board from the engine, built from simple shapes so it needs no model
// files. buildKingdom takes the three.js module, so the same code runs in the browser and in the Node test.

export const SEAT_COLORS = ['#56B4E9', '#E69F00', '#009E73', '#CC79A7'];
const TERRAIN = {
  plain: '#55633a', farm: '#9c7f3a', forest: '#2c4a2b', mine: '#5f5c58', village: '#6f6150',
  castle: '#4d4945', bridge: '#5b4936', throne: '#6e6142', river: '#24576f',
};

/** A small seeded generator, so the scene is the same on every load. */
export function seeded(seed = 7) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/**
 * @param {any} THREE the three.js module
 * @param {{ n: number, tiles: { t: string, o: number | null, f?: boolean }[] }} map
 * @param {{ rand?: () => number, lowDetail?: boolean }} [opts]
 */
export function buildKingdom(THREE, map, opts = {}) {
  const rand = opts.rand ?? seeded(11);
  const n = map.n, half = (n - 1) / 2;
  const root = new THREE.Group();
  const anim = { flags: [], water: [], glow: null, crown: null, motes: null, pulses: [] };
  const spots = [];
  const mats = new Map();
  const mat = (color, extra = {}) => {
    const key = color + JSON.stringify(extra);
    if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...extra }));
    return mats.get(key);
  };
  const mesh = (geo, m, x, y, z, shadow = true) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = shadow; o.receiveShadow = true;
    return o;
  };
  const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);

  // The plinth: two stepped slabs of dark stone and earth, so the board reads as a table-top diorama.
  root.add(mesh(new THREE.BoxGeometry(n + 1.2, 0.5, n + 1.2), mat('#2a241e'), 0, -0.45, 0, false));
  root.add(mesh(new THREE.BoxGeometry(n + 0.5, 0.35, n + 0.5), mat('#3a3027'), 0, -0.1, 0, false));

  const tileGeo = new THREE.BoxGeometry(0.94, 0.22, 0.94);
  const cone = new THREE.ConeGeometry(0.16, 0.42, 7);
  const trunk = new THREE.CylinderGeometry(0.03, 0.04, 0.12, 6);
  const row = new THREE.BoxGeometry(0.72, 0.05, 0.09);
  const house = new THREE.BoxGeometry(0.22, 0.18, 0.2);
  const roof = new THREE.ConeGeometry(0.19, 0.16, 4);
  const rock = new THREE.DodecahedronGeometry(0.2, 0);
  const tower = new THREE.CylinderGeometry(0.09, 0.1, 0.62, 10);
  const towerRoof = new THREE.ConeGeometry(0.13, 0.22, 10);
  const keep = new THREE.BoxGeometry(0.42, 0.46, 0.42);
  const flagGeo = new THREE.PlaneGeometry(0.22, 0.13);
  const pole = new THREE.CylinderGeometry(0.012, 0.012, 0.5, 5);
  const wall = new THREE.BoxGeometry(0.94, 0.12, 0.07);

  map.tiles.forEach((tile, i) => {
    const x = (i % n) - half, z = Math.floor(i / n) - half;
    const seat = tile.o == null ? null : SEAT_COLORS[tile.o];
    const base = TERRAIN[tile.t] ?? TERRAIN.plain;
    if (tile.t === 'river') {
      const w = mesh(new THREE.BoxGeometry(0.98, 0.1, 0.98), mat('#1d4a60', { roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.92, emissive: '#0c2633' }), x, 0.05, z, false);
      anim.water.push({ o: w, p: rand() * 6.28 });
      root.add(w);
      return;
    }
    const top = seat ? mix(base, seat, 0.42) : new THREE.Color(base);
    if (tile.t !== 'castle' && tile.t !== 'throne') spots.push({ x, z, seat: tile.o });
    root.add(mesh(tileGeo, mat(`#${top.getHexString()}`), x, 0.13, z));
    const y = 0.24;
    if (tile.t === 'forest') {
      const k = opts.lowDetail ? 2 : 3;
      for (let j = 0; j < k; j++) {
        const px = x + (rand() - 0.5) * 0.55, pz = z + (rand() - 0.5) * 0.55, s = 0.8 + rand() * 0.5;
        const t = mesh(trunk, mat('#4a3222'), px, y + 0.06, pz); root.add(t);
        const c = mesh(cone, mat(rand() < 0.5 ? '#2f6b3a' : '#24573a'), px, y + 0.3 * s, pz); c.scale.setScalar(s); root.add(c);
      }
    } else if (tile.t === 'farm') {
      for (let j = -1; j <= 1; j++) root.add(mesh(row, mat('#d4b45a', { roughness: 0.95 }), x, y + 0.02, z + j * 0.22));
    } else if (tile.t === 'mine') {
      const r = mesh(rock, mat('#8a857f', { flatShading: true }), x, y + 0.12, z); r.rotation.set(rand(), rand(), rand()); root.add(r);
      root.add(mesh(new THREE.OctahedronGeometry(0.07), mat('#f2c14e', { emissive: '#8a5a00', metalness: 0.6, roughness: 0.3 }), x + 0.18, y + 0.08, z + 0.12));
    } else if (tile.t === 'village') {
      for (const [dx, dz] of [[-0.18, -0.12], [0.16, 0.14]]) {
        root.add(mesh(house, mat('#d8c8a8'), x + dx, y + 0.09, z + dz));
        const rf = mesh(roof, mat(seat ?? '#8c3b2e'), x + dx, y + 0.26, z + dz); rf.rotation.y = Math.PI / 4; root.add(rf);
      }
    } else if (tile.t === 'bridge') {
      for (let j = -2; j <= 2; j++) root.add(mesh(new THREE.BoxGeometry(0.16, 0.05, 0.9), mat('#7a5a3a'), x + j * 0.18, y + 0.01, z));
    } else if (tile.t === 'castle') {
      root.add(mesh(keep, mat('#9a948c'), x, y + 0.23, z));
      for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
        root.add(mesh(tower, mat('#8a847c'), x + dx, y + 0.31, z + dz));
        root.add(mesh(towerRoof, mat(seat ?? '#6a5a4a'), x + dx, y + 0.73, z + dz));
      }
      root.add(mesh(pole, mat('#3a3027'), x, y + 0.7, z));
      if (seat) {
        const f = mesh(flagGeo, mat(seat, { side: THREE.DoubleSide, emissive: seat, emissiveIntensity: 0.25 }), x + 0.11, y + 0.88, z, false);
        anim.flags.push({ o: f, p: rand() * 6.28 });
        root.add(f);
      }
    } else if (tile.t === 'throne') {
      root.add(mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.12, 24), mat('#c9a24a', { metalness: 0.7, roughness: 0.35 }), x, y + 0.06, z));
      root.add(mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.12, 24), mat('#e0bb5c', { metalness: 0.75, roughness: 0.3 }), x, y + 0.18, z));
      const crown = new THREE.Group();
      const gold = mat('#ffd36b', { metalness: 0.85, roughness: 0.25, emissive: '#7a5200', emissiveIntensity: 0.6 });
      crown.add(mesh(new THREE.TorusGeometry(0.17, 0.035, 10, 32), gold, 0, 0, 0));
      crown.children[0].rotation.x = Math.PI / 2;
      for (let j = 0; j < 5; j++) {
        const a = (j / 5) * Math.PI * 2;
        crown.add(mesh(new THREE.ConeGeometry(0.045, 0.14, 6), gold, Math.cos(a) * 0.17, 0.08, Math.sin(a) * 0.17));
      }
      crown.position.set(x, y + 0.5, z);
      anim.crown = crown;
      root.add(crown);
      const glow = new THREE.PointLight('#ffcc66', 2.5, 4, 1.6);
      glow.position.set(x, y + 0.8, z);
      anim.glow = glow;
      root.add(glow);
    }
    if (tile.f && seat) {
      for (const [dx, dz, r] of [[0, -0.44, 0], [0, 0.44, 0], [-0.44, 0, 1], [0.44, 0, 1]]) {
        const w = mesh(wall, mat('#a39a8c'), x + dx, y + 0.06, z + dz); if (r) w.rotation.y = Math.PI / 2; root.add(w);
      }
    }
  });

  // Warm motes drifting over the board.
  const count = opts.lowDetail ? 90 : 220;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { pos[i * 3] = (rand() - 0.5) * (n + 2); pos[i * 3 + 1] = rand() * 4; pos[i * 3 + 2] = (rand() - 0.5) * (n + 2); }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  anim.motes = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#ffd9a0', size: 0.06, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  root.add(anim.motes);

  // Claim pulses: every so often a ring of a king's colour spreads over a tile, like a claim landing in a round.
  const ringGeo = new THREE.RingGeometry(0.36, 0.46, 40);
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    root.add(m);
    anim.pulses.push({ m, born: -10 });
  }
  let nextPulse = 0.8, pulseAt = 0;

  /** Move everything that moves. @param {number} t seconds */
  function update(t) {
    if (t >= nextPulse && spots.length) {
      const p = anim.pulses[pulseAt++ % anim.pulses.length], spot = spots[Math.floor(rand() * spots.length)];
      const seat = spot.seat ?? Math.floor(rand() * 4);
      p.m.material.color.set(SEAT_COLORS[seat]);
      p.m.position.set(spot.x, 0.27, spot.z);
      p.born = t; p.m.visible = true;
      nextPulse = t + 0.9 + rand() * 1.1;
    }
    for (const p of anim.pulses) {
      const age = t - p.born;
      if (age < 0 || age > 1.6) { p.m.visible = false; continue; }
      const k = age / 1.6;
      p.m.scale.setScalar(0.4 + k * 1.5);
      p.m.material.opacity = (1 - k) * 0.9;
    }
    for (const f of anim.flags) { f.o.rotation.y = Math.sin(t * 2.2 + f.p) * 0.35; f.o.scale.x = 1 + Math.sin(t * 3.1 + f.p) * 0.06; }
    for (const w of anim.water) w.o.position.y = 0.05 + Math.sin(t * 1.4 + w.p) * 0.012;
    if (anim.crown) { anim.crown.rotation.y = t * 0.6; anim.crown.position.y = 0.74 + Math.sin(t * 1.5) * 0.05; }
    if (anim.glow) anim.glow.intensity = 2.2 + Math.sin(t * 2) * 0.6;
    const p = anim.motes.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { let y = p.getY(i) + 0.004; if (y > 4) y = 0; p.setY(i, y); }
    p.needsUpdate = true;
  }
  return { root, update, anim };
}
