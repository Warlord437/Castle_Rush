// @ts-nocheck
// The itch.io package: one zip with the game as index.html, the same page as the site's play.html except that it
// links back to the public site (an embedded page's own address is no use to a friend).
import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { zip, crc32 } from '../../../tools/web/zip.js';
import { page, itchZip, SITE } from '../../../tools/web/build.mjs';
import { makeDocument } from './fakedom.js';

/** Read every file back out of a zip through its central directory. */
function unzip(buf) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(end >= 0, 'zip has an end record');
  const count = buf.readUInt16LE(end + 10);
  let at = buf.readUInt32LE(end + 16);
  const files = {};
  for (let i = 0; i < count; i++) {
    assert.equal(buf.readUInt32LE(at), 0x02014b50);
    const crc = buf.readUInt32LE(at + 16), csize = buf.readUInt32LE(at + 20), n = buf.readUInt16LE(at + 28), off = buf.readUInt32LE(at + 42);
    const name = buf.toString('utf8', at + 46, at + 46 + n);
    assert.equal(buf.readUInt32LE(off), 0x04034b50);
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const data = inflateRawSync(buf.subarray(start, start + csize));
    assert.equal(crc32(data), crc, `${name} checks out`);
    files[name] = data.toString('utf8');
    at += 46 + n;
  }
  return files;
}

test('the zip writer round-trips files and gives the same bytes every time', () => {
  const files = [{ name: 'index.html', data: '<p>hi</p>' }, { name: 'a/b.txt', data: Buffer.from('x'.repeat(5000)) }];
  const z = zip(files);
  assert.deepEqual(unzip(z), { 'index.html': '<p>hi</p>', 'a/b.txt': 'x'.repeat(5000) });
  assert.ok(z.equals(zip(files)));
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
  assert.throws(() => zip([{ name: '../x', data: '' }]));
  assert.throws(() => zip([{ name: '/abs.html', data: '' }]));
});

test('the itch.io package holds only index.html, which links back to the public site', () => {
  const files = unzip(itchZip({ collect: '' }));
  assert.deepEqual(Object.keys(files), ['index.html']);
  const html = files['index.html'];
  assert.ok(html.includes(`const HOME = ${JSON.stringify(SITE)}`));
  assert.ok(page({ collect: '' }).includes('const HOME = ""'), 'the site copy links nowhere else');
  // Apart from the home address the two pages are the same game.
  assert.equal(html.replace(`const HOME = ${JSON.stringify(SITE)}`, 'H'), page({ collect: '' }).replace('const HOME = ""', 'H'));
  // itch.io serves the zip from a folder on its own server: nothing may load from an absolute path or plain http.
  assert.ok(!/(?:src|href)="\/(?!\/)/.test(html), 'no absolute paths');
  assert.ok(!/(?:src|href)="http:/.test(html), 'no plain http');
  assert.ok(!html.includes('frontier-outpost.onrender.com') || html.includes('https://frontier-outpost.onrender.com'));
  assert.throws(() => page({ home: 'http://example.com/' }));
});

test('in the itch.io copy the header link opens the public intro page in a new tab', () => {
  const html = page({ collect: '', home: SITE });
  const doc = makeDocument(html.replace(/<script>[\s\S]*?<\/script>/, ''));
  const win = { listeners: {}, addEventListener(t, f) { (this.listeners[t] ??= []).push(f); } };
  doc.parentNode = win;
  const g = { document: doc, window: win, localStorage: { getItem: () => null, setItem() {} }, Math, Date: { now: () => 1700000000000 } };
  new Function(...Object.keys(g), html.match(/<script>\n([\s\S]*?)\n<\/script>/)[1])(...Object.values(g));
  const home = doc.getElementById('homelink');
  assert.ok(!home.hidden);
  assert.equal(home.getAttribute('href'), SITE);
  assert.equal(home.getAttribute('target'), '_blank');
});
