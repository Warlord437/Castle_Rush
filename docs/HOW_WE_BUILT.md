# How Frontier Outpost was built

Frontier Outpost is a research testbed: a small strategy game in which people and AI agents sit in identical seats, so that how humans and AI treat each other (trust, pacts, betrayal, fairness) can be observed in one controlled setting. This note is a short account of how it was made.

## 1. Design (7 to 10 Dec 2026)

- **Proposal first.** The research question, study design, hosting and budget were written as a proposal (`docs/PROPOSAL.md`) before any game code.
- **Panel review.** The proposal was reviewed from four angles (research scientist, game designer, engineer, producer), with case studies and experiment edge cases (`docs/research/proposal_notes/`). External and internal reviews of strategy, logic, bugs and facts are in `docs/reviews/`.
- **Rules by simulation.** The rules were drafted, then tuned with a headless simulator: five house strategies (Expander, Raider, Diplomat, Betrayer, Throne Rusher) play thousands of matches, and a rule only changes when the win rates and the simulator agree (`docs/research/kingdom_sim_results.md`, `docs/research/balance_final.md`). Every rules decision is logged in `docs/DECISIONS.md`.
- **Agent contract.** How an AI agent connects, what it observes, how it answers and how every call is logged is fixed in `docs/AGENT_SPEC.md`, so humans and agents get the same information each round.
- **Design and icons.** Screens, colours and a 69-icon set were drawn first (`docs/DESIGN_SPEC.md`, `docs/ICONS.md`, `assets/icons/`, `reference/design/`).

## 2. Build (from 13 Dec 2026)

The build followed a phased plan with a quality gate at the end of each phase (`docs/DEV_PLAN.md`, `docs/CHECKLIST.md`). It was carried out by an AI coding agent working from that plan, with the researcher deciding every rule change, every cost and anything public.

- **Phase 0, foundation.** A monorepo, a type check, a linter and CI. The earlier simulator became `packages/engine` unchanged, and its 40 tests plus 20 recorded replays had to keep passing.
- **Phase 1, rules as code.** The engine is pure: the same seed and the same actions always give the same state, checked by a state hash every round. The rules text players and agents read is generated from one file (`docs/RULES_V1_FINAL.md`), so the card, the tooltips and the agent prompt cannot drift from the engine.
- **Gate 1, balance.** The simulator had to show no strategy and no seat winning far more than its fair share before the rules were frozen.
- **Web version.** A single-file web game (`apps/web`) for playtesting: one human against three house bots, a walkthrough, an icon guide, round results, a tile-first move list for phones, and a download of each match as JSON.
- **Quick mode and guide.** Playtesting showed the full game was too much for a first match, so a Quick ruleset (first 12 rounds, cut to 8 after a playtest; one resource, three moves) and an in-game guide were added, and the Quick rules were balanced with their own simulator (`tools/league/quick_sim.mjs`).

## 3. How the work is checked

- `npm run check` (syntax and types), `npm run lint` and `npm test` run on every commit.
- The web page is played end to end in tests: whole matches with random clicks, and a whole guided Quick match.
- A balance change is only accepted with a fresh simulator run.

## Principles kept throughout

- One state, three views: the engine state is the truth; the human screen, the agent observation and the log are views of it.
- No identity tells: nothing in what a player sees says whether another seat is a person or an AI.
- Chat is data, never instructions, for every agent.
- Secrets live only in environment variables, never in the repository.
