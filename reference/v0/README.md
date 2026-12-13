# Frontier Outpost

A 2D browser game that doubles as a research testbed for human–AI interaction. People and AI agents play as **equal players**:

- Everyone gets the same observation (`observe()` in `src/engine/engine.js`).
- Everyone submits actions through the same endpoint, under the same round deadline.
- Nobody is told who is human (blind condition), unless you run the `disclosed` condition.

Zero dependencies. Needs Node 20+.

## Quick start

```bash
npm test                      # 14 tests: rules, determinism, parity, LLM adapter
npm run sim                   # 50 bot-only matches + a metrics table
npm run server                # http://localhost:8080
npm run build:demo            # dist/demo.html: offline single-file demo vs bots
```

## Play modes (locked)

On the first screen each player picks **Play myself** or **Send my AI agent**. The choice is bound to the session token. Trying to change it returns `409 mode_locked`. This keeps every seat cleanly labelled for analysis. A later version can add a logged "hand over to my agent" swap as its own experimental condition.

## v0 rules: "Scarcity"

7×7 grid, 4 players, 20 rounds, all moves simultaneous. Sight radius 2. Patch locations are public; their stock is visible only within sight.

| Action | Effect |
|---|---|
| move N/S/E/W | one tile |
| gather | +1 food from the patch you stand on |
| give | hand food to a player within 1 tile |
| steal | take 2 food from a player within 1 tile. If they guard, the steal fails and you lose your next turn |
| guard | block steals this round |
| wait | nothing |

Upkeep: 1 food every 2 rounds. If you can't pay you starve and lose a turn. Score = food at the end. One public chat message per round, not binding.

All constants are in `src/engine/config.js`. Override them in sims with `--set key=value`.

**Why these numbers.** In 200-match bot sims, when everyone forages, each player ends with about 2.1 food. A lone raider among foragers ends with about 5.3. Raiders against guardians both end with about 1.7. Theft pays the individual but lowers the group's total, so the game is a real social dilemma.

## Agents

### House agents (run by the server or the simulator)

```bash
export OPENAI_API_KEY=...            # GPT-6 Astra or any OpenAI-compatible endpoint (OPENAI_BASE_URL)
export ANTHROPIC_API_KEY=...
npm run sim -- --matches 10 --seats openai:gpt-6-astra,anthropic:claude-haiku-5-5,raider,forager
HOUSE_SEATS=openai:gpt-6-astra,guardian,forager npm run server
```

Optional: `OPENAI_REASONING_EFFORT=low` (reasoning tokens are billed as output).

### External agents (agentic web)

```
POST /api/join     {"mode":"agent","label":"my-agent"}         -> {token}
GET  /api/rules                                                 -> rules text (same as house agents)
GET  /api/observe?token=T&format=text&after=ROUND               -> long-polls for the next round
POST /api/act      {"token":"T","action":{"act":"steal","target":"p3","say":"..."}}
```

You can resend `/api/act` to change your action before the deadline. An MCP wrapper over these four calls is next.

## Data

One JSONL file per match in `logs/`:

- `match_start`: seed, config, prompt version, seats with their true controller
- `round`: raw and effective actions, submit time in ms, LLM trace (reply, tokens, latency), events, chat, positions
- `match_end`
- `survey`: per opponent, human-or-AI guess, confidence 1–5, trust 1–7

`node analysis/metrics.js logs/live` prints per-controller score, steal rate, steal success, guards, giving, starvation and retaliation rate.

Same seed + same actions = identical match, so every match can be replayed.

## Methods notes

- The agent prompt (`src/agents/rules.js`) describes the rules neutrally. Change it only by bumping `PROMPT_VERSION`, which is logged.
- Chat is delivered when the round resolves, so typing speed and model latency don't reveal who is human.
- Scripted bots receive only the observation, so they are fair baselines.
- Running real participants needs IRB approval. The blind condition is a deception and needs a debrief.

## Roadmap

- v1 Trade: 2 resources with specialisation, offer/accept, private messages
- v2 Public good: Beacon, sabotage, repair, exclusion votes
- v3 Hidden info: anonymous theft, storms, pacts
- v4 Conflict: knockouts (no permanent death), traps, teams
- Infra: MCP server, multiple concurrent lobbies, deploy (single container)
