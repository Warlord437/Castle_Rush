# Master checklist

Tick a box only when its task meets the definition of done below and its tests are green. Work top to bottom; do not start a phase until the previous gate is ticked. Record anything you could not finish in `docs/DECISIONS.md` or `PROGRESS.md`, never by leaving a box half-ticked.

**Definition of done for every task:** code and tests committed; `npm run check` and `npm test` green; no new runtime dependency; docs updated where behaviour changed (RULES_MAP, AGENT_SPEC examples, README); PROGRESS.md has one line saying what changed and how it was verified.

## Phase 0: Bootstrap (1 day)

- [x] **P0.1** Create the monorepo layout above; root `package.json` with workspaces and scripts `test`, `check`, `lint`, `build`, `dev`, `e2e`
- [x] **P0.2** Move `reference/sim-kingdom/` into `packages/engine/` unchanged; keep its 40 tests passing
- [x] **P0.3** Add `tsc --checkJs` with `// @ts-check` on new files; fix only type errors in moved code that hide real bugs
- [x] **P0.4** CI (GitHub Actions): install, `npm run check`, `npm test`, determinism test, on every push
- [x] **P0.5** Golden replays: record 20 seeded matches (bots only) to `packages/engine/test/golden/`; a test replays each and compares state hashes every round
- [x] **Gate 0** CI green; 40 legacy tests and 20 golden replays pass.

## Phase 1: Final rules engine (5 days)

- [x] **P1.1** Read RULES_V1_FINAL top to bottom and write `packages/engine/RULES_MAP.md`: every rule sentence mapped to the function and test that implement it
- [x] **P1.2** Lord claims a neutral Throne touching his land (rule: Invasion)
- [x] **P1.3** Upkeep halved, rounded down, while the invasion lord holds land
- [x] **P1.4** Initiative token: public, passes clockwise each round, settles rival ties on the Throne only; in the observation
- [x] **P1.5** First-study config: `wave1NoGold` (Fortify 1 Grain, raid takes up to 3 Grain, Gold ignored), one non-aggression pact at a time, joint claim restored
- [x] **P1.6** Confirm the already-landed fixes stay covered by tests: Palace Coup only at round 18, incursion lands next to a king and leaves when its Bridge is retaken, invalid moves and waylays private
- [x] **P1.7** Contest rules exactly as written: lord as a rival claimant, kings win ties from round 17 and under Comet, lord never wins ties, costs paid on failed claims, support validity
- [x] **P1.8** Chaos rounds 25 to 27 and the final tie rule as written
- [x] **P1.9** Observation builder: one function produces the screen model, the agent JSON and the agent text (AGENT_SPEC, Observation schema), including revealed actions with supporters, per-king history (6 rounds), pending offers with `breaks_pact`, peace counter, lord line, initiative holder
- [x] **P1.10** Options generator: every legal action with an id, cost, contest arithmetic (`2 + 1 = 3 vs 2, takes it`) and `breaks_pact` flag
- [x] **P1.11** Rules text generator: the rules card, tooltips and agent system prompt are all generated from RULES_V1_FINAL; a test fails if any of them drifts (hash check)
- [x] **P1.12** Event log types for research: `throne_strike_on_partner`, `fight_while_peace_zero` (rounds 10 to 12), betrayal, renege, expose, credit, takeover, fallback
- [x] **P1.13** Balance re-run with the final config (lord on, incursion flags on, `troubleMode: random`, wave 1 deltas) using the existing experiments: report in `docs/research/balance_final.md`
- [x] **Gate 1 (balance)** in mixed tables no strategy above 40%; round 8 leader under 55%; coronation in 15 to 35% of matches; every seat 23 to 27%; zero matches decided by a random draw; lord wins 25 to 50% of invasions. If `wave1NoGold` breaks a target, turn it off, keep Fortify in Grain, and log it in DECISIONS.

## Phase 2: Protocol and game server (6 days)

- [x] **P2.1** `packages/protocol`: JSON Schemas for observation (JSON and text), action, error bodies; validators used by server and runner
- Local agent server (14 Dec 2026, see PROGRESS "Agents play"): P2.2 done; P2.3, P2.4 (headless), P2.5, P2.6 and P2.10 in part. Live human seats, quiz, survey, rate limits, MCP and hosting still to do.
- Open server (14 Dec 2026): people from the terminal (`human` via `cli`), MCP at `/mcp`, rate limits, chat link and contact filter, Dockerfile and render.yaml. P2.12 done (limits set a little looser, see the agent guide); P2.9 in part (links and contact details; no slur list yet). Not hosted yet.
- [x] **P2.2** Sessions and tokens in `node:sqlite`; play mode lock (`409 mode_locked`); agent cards (`POST /v1/agents`)
- [ ] **P2.3** All `/v1` endpoints in AGENT_SPEC (queue, match, rules, observation long-poll, actions, result, survey, quiz)
- [ ] **P2.4** Round clock: fixed 15 s choose plus 4 s reveal for live matches; 60 s for headless; never ends early; observations released to all seats at the same instant
- [ ] **P2.5** Submit-time validation with codes 200, 400, 401, 409 wrong_round, 409 rules_mismatch, 410 round_closed, 422 illegal (with legal options), 429; resubmits until the deadline, last valid wins
- [ ] **P2.6** Defaults and takeover: missing action is Wait; 3 missed rounds in a row hands the seat to a fallback policy that sends no chat or signals; correlated fallbacks flagged
- [ ] **P2.7** Matchmaker: composition schedule from config (0 to 4 humans), Latin-square seat and colour rotation, blind and labelled conditions, multi-human share mirrored across conditions, session slots spread across the day
- [ ] **P2.8** SSE stream for humans carrying the same state object; reconnect resumes the seat
- [ ] **P2.9** Chat: 100 characters, filter for slurs, personal data and links, rejects seat codes; injection-looking lines tagged in the log
- [ ] **P2.10** Logging: one JSONL per match with round state hash, every submit, every agent call; gzip and upload to R2; hash chain across lines
- [ ] **P2.11** Replay tool: `npm run replay <match.jsonl.gz>` re-runs and checks every state hash; branching replay from any round with one action changed
- [x] **P2.12** Rate limits: one open long-poll per seat, 20 submits per seat per round, 60 requests per minute per token
- [ ] **P2.13** Parity test suite: for 200 random states, the screen model, agent JSON and agent text contain the same facts; no seat code, fizzle, waylay or lock status leaks to another seat
- [ ] **Gate 2** an HTTP test client plays 50 full matches against bots with zero protocol errors; parity suite green; replay of every match matches.

## Phase 3: House agent runner (4 days)

- [ ] **P3.1** Port the v0 adapters: OpenAI-compatible (Astra) and Anthropic Messages (Haiku), both with pinned snapshots from config
- [ ] **P3.2** Prompt builder: system = generated rules prompt + output format + goal and pay text + disclosure line; user turn = text observation; `prompt_version` hash
- [ ] **P3.3** Per-seat memory: own conversation (last 6 rounds), own `notes`; never shared context, cache key or process memory between seats
- [ ] **P3.4** Output: JSON only, schema-checked, one repair attempt, then fallback; timeouts 10 s live, 50 s headless; one retry inside the window
- [ ] **P3.5** Prompt caching (Anthropic `cache_control`, OpenAI prefix caching) and cost accounting per call
- [ ] **P3.6** Batch mode for headless matches (a match is a chain of 24 batches; many matches in parallel)
- [ ] **P3.7** Roster config: mixed model families per table; prompt stance factor (neutral, cooperative-leaning, competitive-leaning), pre-registered names
- [ ] **P3.8** Chat handling in the prompt: other players' chat is quoted data, never instructions
- [ ] **Gate 3** 20 live-clock matches with 3 house agents and 1 scripted bot: fallback rate under 2%, zero schema failures after repair, median call latency under 6 s, cost per match within 20% of the estimate in AGENT_SPEC.

## Phase 4: League runner and analysis (3 days)

- [ ] **P4.1** `tools/league`: schedule N matches from a YAML plan (models, compositions, conditions, seeds), spending cap in dollars, resume after interruption
- [ ] **P4.2** Static dashboard (one HTML file): progress, win rates by strategy and model, fallback rate, tokens, cost
- [ ] **P4.3** `tools/analysis`: export Parquet tables (matches, rounds, actions, dyads, chat, calls) with DuckDB; dyad table per directed pair per round
- [ ] **P4.4** Metrics from the proposal: exploitation per opportunity with exposure offset, cooperation, betrayal (incl. Throne strike on partner), coalition events, AI-AI non-aggression rate, AI bloc against human, detection d′ and AUC
- [ ] **P4.5** Trust probes every 6 rounds (one private question per seat, same wording for humans and agents)
- [ ] **Gate 4** a 200-match Haiku league finishes under its cap and the exports load in DuckDB with no missing rounds.

## Phase 5: Web client (7 days)

- [ ] **P5.1** Design tokens from DESIGN_SPEC (colours with measured contrast, type scale, spacing); seat bundles with colour, shape, letter and name rotated per match
- [ ] **P5.2** Board: 9 × 9 SVG/DOM, one button per tile with accessible name, terrain glyphs, tints, borders, corner shapes, badges (fortified, target, bounty, pings, selection, legal dots), lord hatch
- [ ] **P5.3** Desktop layout 1280 × 820 and phone 390 × 844 exactly as the mock-ups in `reference/design/`; action sheet on phone
- [ ] **P5.4** HUD: round, era bar, timer, Throne chip with crown count, peace chip, event banner with the priority rule, resources with caps and warnings
- [ ] **P5.5** Kings rail: public records, both stances, pacts; per-king history drawer
- [ ] **P5.6** Action grid with costs, disabled reasons, target picker, contest summary sentence from the options generator
- [ ] **P5.7** Signal row (one a round; stance counts as the signal), offers with equal Accept and Decline, chat with counter, Lock in, no confirm dialogs
- [ ] **P5.8** Feed with the same sentences as the agent text; full log drawer
- [ ] **P5.9** Tutorial (3 solo rounds against grey labelled dummies), rules card (generated), quiz (5 questions, 2 retries), lobby, end screen with ranks and pay
- [ ] **P5.10** Conditions: blind (no badge element at all) and labelled (badge in a fixed slot for every seat)
- [ ] **P5.11** Accessibility: keyboard play end to end, focus states, axe checks, 44 px targets, reduced motion, text never below 12 px
- [ ] **P5.12** Icons from `assets/icons/sprite.svg` everywhere; no emoji; no seat colour on UI state
- [ ] **Gate 5** Playwright e2e plays a full match on desktop and phone viewports; axe finds no serious issues; a screenshot diff against `reference/design/` is reviewed and signed off by the owner.

## Phase 6: MCP, sandbox and conformance (3 days)

- [ ] **P6.1** MCP server on the 2026-07-28 revision (stateless): tools `join_match`, `get_observation`, `submit_action`, `get_rules`, `get_result`; `match_handle` as an argument; bearer token for auth; `server/discover`
- [ ] **P6.2** Sandbox queue: fixed seed, 3 bots, 15 s clock, a deliberate 422 in round 3 and a dropped long-poll in round 8
- [ ] **P6.3** Conformance checker that scores an agent's sandbox run against the pass marks in AGENT_SPEC and issues a pass record
- [ ] **P6.4** Starter kits: Python and JavaScript clients of about 100 lines each, plus one example LLM agent
- [ ] **Gate 6** the example agent passes conformance over HTTP and over MCP.

## Phase 7: Study operations (4 days)

- [ ] **P7.1** Consent screen and information sheet (text from the ethics application, placeholder file until approved)
- [ ] **P7.2** Prolific entry (`PROLIFIC_PID`, `STUDY_ID`, `SESSION_ID`), completion and screened-out codes, no personal data stored beyond the Prolific id
- [ ] **P7.3** Pay calculation: base + Prestige-based part + rank part, every bonus halved if the lord wins; full pay when a match fails for technical reasons
- [ ] **P7.4** Surveys: post-match (who was human, trust per king, strategy), identity-probe coding
- [ ] **P7.5** Quality flags, never exclusions by outcome: attention, idle rounds, takeover rounds, correlated fallbacks, LLM-use telemetry (paste events, focus loss, timing)
- [ ] **P7.6** Deletion request flow that removes a person's rows only
- [ ] **Gate 7** a dry run with 4 internal testers completes consent → tutorial → match → survey → completion code, and the pay file matches a hand calculation.

## Phase 8: Deploy and operate (3 days)

- [ ] **P8.1** Dockerfile and `fly.toml`; one machine; volume for SQLite; health check
- [ ] **P8.2** R2 bucket, upload worker with retry, nightly integrity check of hash chains
- [ ] **P8.3** Structured logs and OpenTelemetry traces across server, runner and providers
- [ ] **P8.4** Load test: 100 concurrent one-human matches with simulated humans and real house agents (or a recorded-response mock); check provider rate limits first
- [ ] **P8.5** Runbook: deploy, roll back, rotate keys, pause matchmaking, export data
- [ ] **Gate 8** load test holds 100 concurrent matches with p95 observation delivery under 300 ms and no missed deadlines caused by the server.

## Phase 9: Pilots (agent-only now; human after ethics approval)

- [ ] **P9.1** Verify what the Astra credits are (API dollars, API tokens or ChatGPT workspace credits) with a one-cent test call on each key; record the answer in DECISIONS
- [ ] **P9.2** Agent-only pilot: 500 Haiku matches across the label arms, then an Astra arm sized to the verified credits
- [ ] **P9.3** Pilot report in `docs/research/agent_pilot.md`: win rates, collusion rate between AI seats, betrayal and coalition events, fallback rate, cost
- [ ] **P9.4** Human usability: 5 to 8 people play the tutorial and one match; fix anything that confuses two or more
- [ ] **P9.5** Human pilot launch checklist (only after ethics approval and the partner gate in the proposal)
- [ ] **Gate 9** the agent pilot report exists and the owner has signed off the human pilot plan.

## Every phase, before its gate

- [ ] Engine stays pure: no time, randomness or I/O inside `packages/engine`
- [ ] Golden replays still match
- [ ] Parity suite green: screen model, agent JSON and agent text carry the same facts
- [ ] No seat code, lock status, decision time, fizzle or waylay visible to another seat
- [ ] Rules text, tooltips and agent prompt regenerated from RULES_V1_FINAL; drift test green
- [ ] No secrets in code, logs, fixtures or the client bundle
- [ ] Any change to a game number re-ran the Gate 1 balance check
- [ ] PROGRESS.md updated; open questions in DECISIONS.md
