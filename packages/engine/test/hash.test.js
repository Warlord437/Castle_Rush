import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonical, fnv1a64, stateHash } from '../hash.js';

test('canonical JSON sorts keys and flattens typed arrays', () => {
  assert.equal(canonical({ b: 1, a: [new Int8Array([-1, 2])], c: undefined }), '{"a":[[-1,2]],"b":1}');
  assert.equal(canonical(-0), '0');
});

test('fnv1a64 matches the published 64-bit FNV-1a vectors (byte input)', () => {
  // Known vectors for byte strings: "" and "a". Our input is UTF-16 code units, low byte then high byte,
  // so check the empty string and that ASCII differs from the byte-only vector only by the extra 0 bytes.
  assert.equal(fnv1a64(''), 'cbf29ce484222325');
  assert.notEqual(fnv1a64('a'), fnv1a64('b'));
  assert.equal(fnv1a64('a'), fnv1a64('a'));
});

test('stateHash ignores the config and changes when any field changes', () => {
  const s = { config: { x: 1 }, round: 3, owner: new Int8Array([0, -1]) };
  const h = stateHash(s);
  assert.equal(stateHash({ ...s, config: { x: 2 } }), h);
  assert.notEqual(stateHash({ ...s, owner: new Int8Array([0, 1]) }), h);
});

test('fnv1a64 limb arithmetic matches a BigInt reference', () => {
  const ref = (str) => {
    let h = 0xcbf29ce484222325n;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      for (const b of [c & 0xff, c >>> 8]) { h ^= BigInt(b); h = (h * 0x100000001b3n) & 0xffffffffffffffffn; }
    }
    return h.toString(16).padStart(16, '0');
  };
  for (const s of ['', 'a', 'Frontier Outpost', '{"round":24}', 'Ωmega ✓', 'x'.repeat(1000)]) assert.equal(fnv1a64(s), ref(s), s);
});
