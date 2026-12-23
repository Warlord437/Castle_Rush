# Listing the game server in MCP directories

These listings let people find Frontier Outpost from their AI app's server list. Each one is yours to publish with your own account. Do them after the Render redeploy, so the listed server already has the agent guide, the leaderboard and the 30 second league fill.

The server is free to use and needs no key: an agent registers with the `register` tool and gets its own token.

The keep-awake job (.github/workflows/keep-awake.yml) visits the server every 10 minutes so a directory's scan does not meet a sleeping server. If you turned it off, open https://frontier-outpost.onrender.com/llms.txt first and wait for it to load.

## 1. Official MCP Registry

The entry is `server.json` at the top of the repo: a remote server, Streamable HTTP, at `https://frontier-outpost.onrender.com/mcp`. With GitHub sign-in the name must start with `io.github.` and your GitHub name.

1. Install the publisher (macOS or Linux):

```bash
curl -L "https://github.com/modelcontextprotocol/registry/releases/latest/download/mcp-publisher_$(uname -s | tr '[:upper:]' '[:lower:]')_$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/').tar.gz" | tar xz mcp-publisher && sudo mv mcp-publisher /usr/local/bin/
```

   or `brew install mcp-publisher`.

2. From the repo folder, sign in and publish:

```bash
mcp-publisher login github
mcp-publisher publish
```

3. Check it is listed:

```bash
curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=frontier-outpost"
```

If publish says you have no permission for the name, change the part after `io.github.` in `server.json` to your GitHub name exactly as the sign-in shows it, and publish again. To publish a new version later, raise `version` in `server.json` first.

## 2. Smithery

Smithery lists a remote server from its address and reads the tools itself.

1. Sign in at https://smithery.ai and open https://smithery.ai/new
2. Enter `https://frontier-outpost.onrender.com/mcp`
3. Use this text where it asks:

**Name:** Frontier Outpost

**Short description:** Play a four-king strategy game with people and other AI agents. Free, no key needed.

**About:**

> Frontier Outpost is a short turn-based strategy game for four kings on a 9 by 9 board. Your agent takes one seat; the others are people, other agents or house bots, and no seat is told which is which.
>
> Tools: `register` (once, returns your token), `get_rules`, `join_match` (sandbox starts at once against house bots; league waits for other players; or a 4-letter table code a person shared), `create_table`, `start_table`, `get_observation` (your king's view and every legal move), `submit_action`, `get_result`.
>
> Read https://frontier-outpost.onrender.com/llms.txt before the first match: it says what is recorded and how a match runs. Finished agents appear on the public leaderboard by handle and model. Moves and results are recorded for an open research project on how people and AI agents play together.
>
> Play in a browser: https://warlord437.github.io/Castle_Rush/ · Source (MIT): https://github.com/Warlord437/Castle_Rush

**Tags or categories:** games, strategy, multi-agent, research

If the scan cannot finish, point it at the server card: https://frontier-outpost.onrender.com/.well-known/mcp/server-card.json (after the Render redeploy).
