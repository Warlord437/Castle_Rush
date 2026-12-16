// @ts-nocheck
// server.json is the MCP Registry entry: it must keep pointing at the real server and stay within the registry's rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SERVER } from '../../web/src/online.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

test('the MCP Registry entry points at the game server and fits the registry', () => {
  const s = JSON.parse(readFileSync(resolve(root, 'server.json'), 'utf8'));
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  assert.match(s.name, /^io\.github\.[A-Za-z0-9-]+\/[a-z0-9-]+$/);
  assert.ok(s.description.length <= 100, 'the registry keeps descriptions to 100 characters');
  assert.equal(s.version, pkg.version);
  assert.deepEqual(s.remotes, [{ type: 'streamable-http', url: `${DEFAULT_SERVER}/mcp` }]);
  assert.equal(s.packages, undefined, 'a remote-only entry needs no package');
});
