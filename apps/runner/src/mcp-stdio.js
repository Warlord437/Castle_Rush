// @ts-check
// Local MCP bridge for agent apps that start tools as a program (Claude Desktop, Claude Code, Cursor and others):
// reads JSON-RPC lines on stdin, forwards each to the game server's POST /mcp, writes the reply on stdout.
//   node apps/runner/src/mcp-stdio.js --server https://your-game-server
// Apps that take a URL can skip this and use <server>/mcp directly.
import { createInterface } from 'node:readline';

const i = process.argv.indexOf('--server');
const server = (i > 0 ? process.argv[i + 1] : process.env.FO_SERVER ?? 'http://127.0.0.1:8080').replace(/\/+$/, '');
const rl = createInterface({ input: process.stdin });
rl.on('line', async (line) => {
  if (!line.trim()) return;
  let id = null;
  try { id = JSON.parse(line).id ?? null; } catch { /* the server answers the parse error */ }
  try {
    const r = await fetch(`${server}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: line });
    if (r.status === 202) return;
    process.stdout.write(`${JSON.stringify(await r.json())}\n`);
  } catch (e) {
    if (id != null) process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32000, message: `game server unreachable: ${/** @type {any} */ (e).message}` } })}\n`);
  }
});
