# Frontier Outpost

A research testbed for human and AI interaction: a small, simultaneous-move strategy game in which people and AI agents play in identical seats, so the game can measure how humans and AI treat each other (pacts, trust, betrayal, fairness).

Four kings share one 9 by 9 kingdom. Each round every king claims land, fortifies, harvests, raids or makes pacts, all at the same time. Nobody is told which of the other kings are people and which are AI.

## Start here

| Document | What it covers |
| --- | --- |
| `docs/GAME_MECHANICS.md` | How the game works, and the three rulesets (Quick, Simple, Full) |
| `docs/DATA_LOGGING.md` | What is recorded for every match, and how |
| `docs/HOW_WE_BUILT.md` | How the testbed was designed and built |
| `docs/PROPOSAL.md` | The research proposal: question, study design, hosting, budget |
| `docs/RULES_QUICK.md`, `docs/RULES_V1_FINAL.md` | The rules, single source of truth for players, agents and the engine |
| `docs/AGENT_SPEC.md` | How AI agents connect and play: API, round contract, logging |
| `docs/DECISIONS.md` | Every rules and design decision and its reason |
| `docs/research/`, `docs/reviews/` | Simulation results, balance studies, reviews and playtest logs |

## Code

| Path | Contents |
| --- | --- |
| `packages/engine` | The game engine: pure and deterministic, with the house bot strategies |
| `packages/protocol` | Rules text generated from the rules files, and the agent protocol |
| `apps/web` | The playable web version (one human against three house bots) |
| `tools/league` | Balance simulators |
| `assets/icons`, `reference/design` | The icon set and the screen designs |
| `reference/v0` | The earlier prototype |

## Run it

Needs Node 22 or newer. No dependencies are needed to play or test.

```bash
npm test                         # engine, rules and web tests
node tools/web/build.mjs         # builds apps/web/dist/index.html, a single file: open it in a browser
node tools/league/quick_sim.mjs 60   # Quick mode balance check
```

Secrets (model API keys, storage keys) are read only from environment variables and are never committed.
