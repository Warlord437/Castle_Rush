// @ts-check
// A small zip writer for the itch.io package: deflated files, a fixed date so the same input gives the same bytes.
// Node's zlib does the compression, so the repo still has no dependencies.
import { deflateRawSync } from 'node:zlib';

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();

/** CRC-32 as zip uses it. @param {Buffer} buf */
export function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Zip the given files, in order. @param {{ name: string, data: Buffer|string }[]} files @returns {Buffer} */
export function zip(files) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const f of files) {
    if (!/^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(f.name) || f.name.split('/').some((p) => /^\.+$/.test(p))) throw new Error(`bad file name in zip: ${f.name}`);
    const data = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data, 'utf8');
    const packed = deflateRawSync(data, { level: 9 }), name = Buffer.from(f.name, 'utf8'), crc = crc32(data);
    // Shared fields: version 20, no flags, deflate, 00:00 on 1 Jan 1980, crc, sizes, name length, no extra.
    const common = (b, at) => {
      b.writeUInt16LE(20, at); b.writeUInt16LE(0, at + 2); b.writeUInt16LE(8, at + 4);
      b.writeUInt16LE(0, at + 6); b.writeUInt16LE(33, at + 8); b.writeUInt32LE(crc, at + 10);
      b.writeUInt32LE(packed.length, at + 14); b.writeUInt32LE(data.length, at + 18);
      b.writeUInt16LE(name.length, at + 22); b.writeUInt16LE(0, at + 24);
    };
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); common(local, 4);
    const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); common(central, 6);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, packed); centrals.push(central, name);
    offset += local.length + name.length + packed.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}
