# Frontier Outpost: handoff package

Everything needed to build Frontier Outpost to completion on a new computer with an AI coding agent (Astra). Unzip, open the folder in the agent's workspace, and paste the kickoff prompt from `prompts/ASTRA_PROMPTS.md`.

## What the game is

Four kings share one 9 × 9 kingdom for 24 simultaneous rounds. Each claims land, pays upkeep, forms pacts, raids, betrays, and copes with random troubles and a foreign lord. One king wins by Coronation (holding the Throne three rounds running from round 17) or by Prestige. People and AI agents play in identical seats, so the game measures how humans and AI treat each other.

## What is in here

| Path | Contents |
| --- | --- |
| `AGENTS.md` | Instructions for the coding agent: read order, work loop, rules it must never break |
| `docs/DEV_PLAN.md` | Full development plan: architecture, stack, 10 phases, tasks, gates |
| `docs/CHECKLIST.md` | 94 checkboxes matching the plan, plus per-phase quality checks |
| `docs/RULES_V1_FINAL.md` | The rules, single source of truth |
| `docs/AGENT_SPEC.md` | How agents connect and play: API, round contract, schemas, parity, conformance |
| `docs/DESIGN_SPEC.md` | Screen design spec: layout, colours, copy, depicted state |
| `docs/ICONS.md` + `assets/icons/` | 69-icon set: SVGs, sprite, JSON, preview page |
| `docs/DECISIONS.md` | Open decisions and the defaults to build until decided |
| `docs/PROPOSAL.md` | The full project proposal (research design, hosting, budget) |
| `docs/reviews/` | Strategy, logic, design and playtest reviews, the first rules audit, fact check, external review |
| `docs/research/` | Rules spec draft, simulation results, background research |
| `reference/sim-kingdom/` | Working Kingdom engine and simulator, 40 tests, zero dependencies |
| `reference/v0/` | The earlier working game: server, web client, LLM adapters |
| `reference/design/` | The final screens and icon sheet: PNG screenshots plus artboard sources |
| `tools/icons_src.py` | Icon generator |
| `prompts/ASTRA_PROMPTS.md` | Prompts to paste into Astra, one per phase |

## Quick check on the new computer

```bash
node --version          # needs 24 or newer
node --test reference/sim-kingdom/test/*.test.js   # 40 tests pass
(cd reference/v0 && node --test test/*.test.js)    # 14 tests pass
python3 tools/icons_src.py    # then open assets/icons/preview.html in a browser
```

## Secrets you will need later

Set these as environment variables only, never in files: `OPENAI_API_KEY` and `OPENAI_BASE_URL` (Astra), `ANTHROPIC_API_KEY` (Haiku 5.5), `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `SESSION_SECRET`, and the Prolific study ids when the human study starts.

## Living documents

The proposal and the agent spec also live as editable docs on claude.ai: the proposal at https://claude.ai/artifact/TGJdVmS6pWi4r1TKUfC1TK and the agent spec at https://claude.ai/artifact/Kk6jaX9wozAQ4CJ8DusSt4. The copies here are snapshots from 10 Dec 2026.
