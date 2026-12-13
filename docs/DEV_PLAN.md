# Frontier Outpost: full development plan

Owner: Tathagata. Builder: Astra (AI coding agent) on a separate computer. Version 1.0, 10 Dec 2026.

## 1. What "done" means

The project is done when all of the following are true.

1. A pure, deterministic Kingdom engine implements `docs/RULES_V1_FINAL.md` exactly, with every rule covered by a test and every match replayable to the same state hash.
2. One game server serves humans in a browser and AI agents over HTTP and MCP, using the round contract in `docs/AGENT_SPEC.md`.
3. House agents (GPT-6 Astra and Claude Haiku 5.5) play through the same contract with per-seat memory, logging every call.
4. A league runner plays thousands of agent-only matches with a spending cap and exports analysis-ready data.
5. The web client matches `docs/DESIGN_SPEC.md` on desktop and phone, uses the icon set in `assets/icons/`, passes accessibility checks, and includes the tutorial, quiz, rules card and survey.
6. Study operations work end to end: consent, Prolific entry and completion, pay calculation, surveys, deletion requests.
7. It is deployed on Fly.io with logs on Cloudflare R2 and has passed a 100-concurrent-match load test.
8. The agent-only pilot has run and its report is written; the human pilot is ready to launch once ethics approval exists.

## 2. Sources of truth, in order of precedence

| Rank | File | Governs |
| --- | --- | --- |
| 1 | `docs/RULES_V1_FINAL.md` | Every game rule and number |
| 2 | `docs/AGENT_SPEC.md` | API, round contract, observation and action schemas, parity, logging, conformance |
| 3 | `docs/DESIGN_SPEC.md` + `assets/icons/` + `reference/design/` | Screens, layout, colours, copy, icons |
| 4 | `docs/PROPOSAL.md` | Research design, study operations, hosting, budget |
| 5 | `docs/DECISIONS.md` | Open choices and their defaults |
| 6 | `docs/reviews/*` and `docs/research/*` | Background and evidence only |

When two sources disagree, the higher rank wins. When a source is silent or unclear, log the question in `docs/DECISIONS.md`, choose the safest option behind a config flag, and keep going.

## 3. Starting point

Everything in `reference/` already works and is tested.

| Folder | What it is | State |
| --- | --- | --- |
| `reference/sim-kingdom/` | Kingdom engine, 7 scripted bots, foreign lord, experiments, 40 tests | Engine for the final rules minus the four deltas in RULES_V1_FINAL; zero dependencies |
| `reference/v0/` | v0 Scarcity game: engine, Node server (join with mode lock, rules, long-poll observe, act, SSE, survey), canvas web client, LLM adapters for OpenAI-compatible and Anthropic APIs, mini bundler | Works; superseded by Kingdom but its server and adapters are the base for phase 2 and 3 |
| `reference/design/` | The final screens and icon sheet: PNG screenshots in `screenshots/` (the visual target) and the artboard sources (`*.dc.html`, exact inline styles; they need the design canvas runtime to render, so read them as source, not in a browser) plus `gen.py` | Visual target for phase 5 |

## 4. Architecture

```text
                       ┌───────────────── apps/web (browser) ─────────────────┐
 humans ──HTTPS──────▶ │ SVG board · HUD · actions · signals · chat · tutorial │
                       └──────────────▲──────────────────────────┬────────────┘
                                      │ SSE (state)               │ POST (actions)
 outside agents ─HTTP─┐               │                           ▼
 outside agents ─MCP──┤   ┌─────────────────── apps/server ───────────────────┐
                      └──▶│ /v1 API · sessions · matchmaker · round clock      │
                          │ validation · chat filter · rate limits · logging   │
                          │        │                     ▲                     │
                          │        ▼                     │ in-process          │
                          │  packages/engine  ◀──── apps/runner (house agents) │
                          │  (pure, seeded)          providers: Astra, Haiku   │
                          └────────┬──────────────────────────────────────────┘
                                   │ JSONL per match (gzip)
                                   ▼
                     Cloudflare R2 ──▶ tools/analysis (DuckDB, Parquet)
 tools/league ── runs headless matches through the same engine and runner ──┘
```

**Monorepo layout** (npm workspaces):

```text
frontier/
  packages/engine/      pure rules engine, RNG, observation builder, options, rules text generator
  packages/protocol/    JSON Schemas for observation, action, errors; validators; shared constants
  apps/server/          HTTP API, SSE, matchmaker, clock, logging, MCP adapter
  apps/runner/          house agent runner: providers, prompts, memory, fallbacks, batch
  apps/web/             browser client
  tools/league/         headless league runner and dashboard
  tools/analysis/       exports and metrics
  tools/icons_src.py    icon generator
  assets/icons/         icon set
  docs/                 this plan and its sources
  test/e2e/             Playwright tests
```

## 5. Stack and constraints

| Area | Choice | Why |
| --- | --- | --- |
| Runtime | Node.js 24 LTS, ES modules, JavaScript with JSDoc types checked by `tsc --checkJs` | Same language as the working reference code; type safety without a build step |
| Runtime dependencies | Only `@modelcontextprotocol/sdk` (2026-07-28 revision) | The proposal limits new dependencies; everything else uses Node built-ins (`node:http`, `node:sqlite`, `node:test`, `node:zlib`, `node:crypto`) |
| Dev dependencies | `typescript` (type check only), `esbuild` (web bundle), `@playwright/test`, `@axe-core/playwright` | Checking, bundling and browser tests only |
| Storage | `node:sqlite` file on a Fly volume for tokens, agent cards, participants, queues; JSONL per match, gzipped to R2 | Logs are the master record |
| Web client | Vanilla ES modules, a tiny `h()` render helper, SVG board with one `<button>` per tile, the icon sprite | 81 tiles need no game engine; buttons give every tile an accessible name |
| Hosting | One Fly.io machine (Free plan), Cloudflare R2 for logs | As chosen in the proposal |
| Models | GPT-6 Astra or GPT-6.2 Astra (pinned snapshot) and Claude Haiku 5.5 (pinned snapshot) | House agents; see DECISIONS for which arm uses which |
| Secrets | Environment variables only: `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `ANTHROPIC_API_KEY`, `R2_*`, `SESSION_SECRET`, `PROLIFIC_*` | Never in code, logs or the client |

## 6. Phases

Each phase lists tasks (IDs match `docs/CHECKLIST.md`), what it delivers, and the gate that must pass before the next phase starts. Effort is in focused agent-days and is a planning guess.

### Phase 0: Bootstrap (1 day)

| ID | Task |
| --- | --- |
| P0.1 | Create the monorepo layout above; root `package.json` with workspaces and scripts `test`, `check`, `lint`, `build`, `dev`, `e2e` |
| P0.2 | Move `reference/sim-kingdom/` into `packages/engine/` unchanged; keep its 40 tests passing |
| P0.3 | Add `tsc --checkJs` with `// @ts-check` on new files; fix only type errors in moved code that hide real bugs |
| P0.4 | CI (GitHub Actions): install, `npm run check`, `npm test`, determinism test, on every push |
| P0.5 | Golden replays: record 20 seeded matches (bots only) to `packages/engine/test/golden/`; a test replays each and compares state hashes every round |

**Gate 0:** CI green; 40 legacy tests and 20 golden replays pass.

### Phase 1: Final rules engine (5 days)

| ID | Task |
| --- | --- |
| P1.1 | Read RULES_V1_FINAL top to bottom and write `packages/engine/RULES_MAP.md`: every rule sentence mapped to the function and test that implement it |
| P1.2 | Lord claims a neutral Throne touching his land (rule: Invasion) |
| P1.3 | Upkeep halved, rounded down, while the invasion lord holds land |
| P1.4 | Initiative token: public, passes clockwise each round, settles rival ties on the Throne only; in the observation |
| P1.5 | First-study config: `wave1NoGold` (Fortify 1 Grain, raid takes up to 3 Grain, Gold ignored), one non-aggression pact at a time, joint claim restored |
| P1.6 | Confirm the already-landed fixes stay covered by tests: Palace Coup only at round 18, incursion lands next to a king and leaves when its Bridge is retaken, invalid moves and waylays private |
| P1.7 | Contest rules exactly as written: lord as a rival claimant, kings win ties from round 17 and under Comet, lord never wins ties, costs paid on failed claims, support validity |
| P1.8 | Chaos rounds 25 to 27 and the final tie rule as written |
| P1.9 | Observation builder: one function produces the screen model, the agent JSON and the agent text (AGENT_SPEC, Observation schema), including revealed actions with supporters, per-king history (6 rounds), pending offers with `breaks_pact`, peace counter, lord line, initiative holder |
| P1.10 | Options generator: every legal action with an id, cost, contest arithmetic (`2 + 1 = 3 vs 2, takes it`) and `breaks_pact` flag |
| P1.11 | Rules text generator: the rules card, tooltips and agent system prompt are all generated from RULES_V1_FINAL; a test fails if any of them drifts (hash check) |
| P1.12 | Event log types for research: `throne_strike_on_partner`, `fight_while_peace_zero` (rounds 10 to 12), betrayal, renege, expose, credit, takeover, fallback |
| P1.13 | Balance re-run with the final config (lord on, incursion flags on, `troubleMode: random`, wave 1 deltas) using the existing experiments: report in `docs/research/balance_final.md` |

**Gate 1 (balance):** in mixed tables no strategy above 40%; round 8 leader under 55%; coronation in 15 to 35% of matches; every seat 23 to 27%; zero matches decided by a random draw; lord wins 25 to 50% of invasions. If `wave1NoGold` breaks a target, turn it off, keep Fortify in Grain, and log it in DECISIONS.

### Phase 2: Protocol and game server (6 days)

| ID | Task |
| --- | --- |
| P2.1 | `packages/protocol`: JSON Schemas for observation (JSON and text), action, error bodies; validators used by server and runner |
| P2.2 | Sessions and tokens in `node:sqlite`; play mode lock (`409 mode_locked`); agent cards (`POST /v1/agents`) |
| P2.3 | All `/v1` endpoints in AGENT_SPEC (queue, match, rules, observation long-poll, actions, result, survey, quiz) |
| P2.4 | Round clock: fixed 15 s choose plus 4 s reveal for live matches; 60 s for headless; never ends early; observations released to all seats at the same instant |
| P2.5 | Submit-time validation with codes 200, 400, 401, 409 wrong_round, 409 rules_mismatch, 410 round_closed, 422 illegal (with legal options), 429; resubmits until the deadline, last valid wins |
| P2.6 | Defaults and takeover: missing action is Wait; 3 missed rounds in a row hands the seat to a fallback policy that sends no chat or signals; correlated fallbacks flagged |
| P2.7 | Matchmaker: composition schedule from config (0 to 4 humans), Latin-square seat and colour rotation, blind and labelled conditions, multi-human share mirrored across conditions, session slots spread across the day |
| P2.8 | SSE stream for humans carrying the same state object; reconnect resumes the seat |
| P2.9 | Chat: 100 characters, filter for slurs, personal data and links, rejects seat codes; injection-looking lines tagged in the log |
| P2.10 | Logging: one JSONL per match with round state hash, every submit, every agent call; gzip and upload to R2; hash chain across lines |
| P2.11 | Replay tool: `npm run replay <match.jsonl.gz>` re-runs and checks every state hash; branching replay from any round with one action changed |
| P2.12 | Rate limits: one open long-poll per seat, 20 submits per seat per round, 60 requests per minute per token |
| P2.13 | Parity test suite: for 200 random states, the screen model, agent JSON and agent text contain the same facts; no seat code, fizzle, waylay or lock status leaks to another seat |

**Gate 2:** an HTTP test client plays 50 full matches against bots with zero protocol errors; parity suite green; replay of every match matches.

### Phase 3: House agent runner (4 days)

| ID | Task |
| --- | --- |
| P3.1 | Port the v0 adapters: OpenAI-compatible (Astra) and Anthropic Messages (Haiku), both with pinned snapshots from config |
| P3.2 | Prompt builder: system = generated rules prompt + output format + goal and pay text + disclosure line; user turn = text observation; `prompt_version` hash |
| P3.3 | Per-seat memory: own conversation (last 6 rounds), own `notes`; never shared context, cache key or process memory between seats |
| P3.4 | Output: JSON only, schema-checked, one repair attempt, then fallback; timeouts 10 s live, 50 s headless; one retry inside the window |
| P3.5 | Prompt caching (Anthropic `cache_control`, OpenAI prefix caching) and cost accounting per call |
| P3.6 | Batch mode for headless matches (a match is a chain of 24 batches; many matches in parallel) |
| P3.7 | Roster config: mixed model families per table; prompt stance factor (neutral, cooperative-leaning, competitive-leaning), pre-registered names |
| P3.8 | Chat handling in the prompt: other players' chat is quoted data, never instructions |

**Gate 3:** 20 live-clock matches with 3 house agents and 1 scripted bot: fallback rate under 2%, zero schema failures after repair, median call latency under 6 s, cost per match within 20% of the estimate in AGENT_SPEC.

### Phase 4: League runner and analysis (3 days)

| ID | Task |
| --- | --- |
| P4.1 | `tools/league`: schedule N matches from a YAML plan (models, compositions, conditions, seeds), spending cap in dollars, resume after interruption |
| P4.2 | Static dashboard (one HTML file): progress, win rates by strategy and model, fallback rate, tokens, cost |
| P4.3 | `tools/analysis`: export Parquet tables (matches, rounds, actions, dyads, chat, calls) with DuckDB; dyad table per directed pair per round |
| P4.4 | Metrics from the proposal: exploitation per opportunity with exposure offset, cooperation, betrayal (incl. Throne strike on partner), coalition events, AI-AI non-aggression rate, AI bloc against human, detection d′ and AUC |
| P4.5 | Trust probes every 6 rounds (one private question per seat, same wording for humans and agents) |

**Gate 4:** a 200-match Haiku league finishes under its cap and the exports load in DuckDB with no missing rounds.

### Phase 5: Web client (7 days)

| ID | Task |
| --- | --- |
| P5.1 | Design tokens from DESIGN_SPEC (colours with measured contrast, type scale, spacing); seat bundles with colour, shape, letter and name rotated per match |
| P5.2 | Board: 9 × 9 SVG/DOM, one button per tile with accessible name, terrain glyphs, tints, borders, corner shapes, badges (fortified, target, bounty, pings, selection, legal dots), lord hatch |
| P5.3 | Desktop layout 1280 × 820 and phone 390 × 844 exactly as `reference/design/screenshots/` (desktop.png, phone.png, phone-action-sheet.png); copy exact sizes and colours from the `*.dc.html` sources; action sheet on phone |
| P5.4 | HUD: round, era bar, timer, Throne chip with crown count, peace chip, event banner with the priority rule, resources with caps and warnings |
| P5.5 | Kings rail: public records, both stances, pacts; per-king history drawer |
| P5.6 | Action grid with costs, disabled reasons, target picker, contest summary sentence from the options generator |
| P5.7 | Signal row (one a round; stance counts as the signal), offers with equal Accept and Decline, chat with counter, Lock in, no confirm dialogs |
| P5.8 | Feed with the same sentences as the agent text; full log drawer |
| P5.9 | Tutorial (3 solo rounds against grey labelled dummies), rules card (generated), quiz (5 questions, 2 retries), lobby, end screen with ranks and pay |
| P5.10 | Conditions: blind (no badge element at all) and labelled (badge in a fixed slot for every seat) |
| P5.11 | Accessibility: keyboard play end to end, focus states, axe checks, 44 px targets, reduced motion, text never below 12 px |
| P5.12 | Icons from `assets/icons/sprite.svg` everywhere; no emoji; no seat colour on UI state |

**Gate 5:** Playwright e2e plays a full match on desktop and phone viewports; axe finds no serious issues; a screenshot diff against `reference/design/` is reviewed and signed off by the owner.

### Phase 6: MCP, sandbox and conformance (3 days)

| ID | Task |
| --- | --- |
| P6.1 | MCP server on the 2026-07-28 revision (stateless): tools `join_match`, `get_observation`, `submit_action`, `get_rules`, `get_result`; `match_handle` as an argument; bearer token for auth; `server/discover` |
| P6.2 | Sandbox queue: fixed seed, 3 bots, 15 s clock, a deliberate 422 in round 3 and a dropped long-poll in round 8 |
| P6.3 | Conformance checker that scores an agent's sandbox run against the pass marks in AGENT_SPEC and issues a pass record |
| P6.4 | Starter kits: Python and JavaScript clients of about 100 lines each, plus one example LLM agent |

**Gate 6:** the example agent passes conformance over HTTP and over MCP.

### Phase 7: Study operations (4 days)

| ID | Task |
| --- | --- |
| P7.1 | Consent screen and information sheet (text from the ethics application, placeholder file until approved) |
| P7.2 | Prolific entry (`PROLIFIC_PID`, `STUDY_ID`, `SESSION_ID`), completion and screened-out codes, no personal data stored beyond the Prolific id |
| P7.3 | Pay calculation: base + Prestige-based part + rank part, every bonus halved if the lord wins; full pay when a match fails for technical reasons |
| P7.4 | Surveys: post-match (who was human, trust per king, strategy), identity-probe coding |
| P7.5 | Quality flags, never exclusions by outcome: attention, idle rounds, takeover rounds, correlated fallbacks, LLM-use telemetry (paste events, focus loss, timing) |
| P7.6 | Deletion request flow that removes a person's rows only |

**Gate 7:** a dry run with 4 internal testers completes consent → tutorial → match → survey → completion code, and the pay file matches a hand calculation.

### Phase 8: Deploy and operate (3 days)

| ID | Task |
| --- | --- |
| P8.1 | Dockerfile and `fly.toml`; one machine; volume for SQLite; health check |
| P8.2 | R2 bucket, upload worker with retry, nightly integrity check of hash chains |
| P8.3 | Structured logs and OpenTelemetry traces across server, runner and providers |
| P8.4 | Load test: 100 concurrent one-human matches with simulated humans and real house agents (or a recorded-response mock); check provider rate limits first |
| P8.5 | Runbook: deploy, roll back, rotate keys, pause matchmaking, export data |

**Gate 8:** load test holds 100 concurrent matches with p95 observation delivery under 300 ms and no missed deadlines caused by the server.

### Phase 9: Pilots (agent-only now; human after ethics approval)

| ID | Task |
| --- | --- |
| P9.1 | Verify what the Astra credits are (API dollars, API tokens or ChatGPT workspace credits) with a one-cent test call on each key; record the answer in DECISIONS |
| P9.2 | Agent-only pilot: 500 Haiku matches across the label arms, then an Astra arm sized to the verified credits |
| P9.3 | Pilot report in `docs/research/agent_pilot.md`: win rates, collusion rate between AI seats, betrayal and coalition events, fallback rate, cost |
| P9.4 | Human usability: 5 to 8 people play the tutorial and one match; fix anything that confuses two or more |
| P9.5 | Human pilot launch checklist (only after ethics approval and the partner gate in the proposal) |

**Gate 9:** the agent pilot report exists and the owner has signed off the human pilot plan.

## 7. Rules that apply to every phase

- **Determinism.** The engine is pure and seeded; no `Date.now()`, `Math.random()` or I/O inside it. Every match replays to the same hashes.
- **One state, three views.** The screen, the agent JSON and the agent text come from one observation builder. Never add a fact to one view only.
- **No identity tells.** Seat codes never leave the server; no lock status, decision time, fizzle or waylay shown to others; rounds never end early.
- **Rules come from one file.** No rule text is typed anywhere else; it is generated from RULES_V1_FINAL.
- **No outcome-based exclusion.** Flag, never delete, data from matches with technical problems; pay people in full.
- **Numbers do not move without the simulator.** Any change to a game number re-runs the Gate 1 balance check.
- **Secrets stay in the environment.** No key in code, logs, client bundles or test fixtures.

## 8. Testing strategy

| Layer | What | Tool |
| --- | --- | --- |
| Engine | Unit tests per rule (RULES_MAP), golden replays, property tests (no negative resources, castles never change owner, one winner) | `node:test` |
| Balance | Experiments from the simulator, run on demand and in CI nightly with a small sample | `tools/league` with bots |
| Protocol | Schema tests, every error code, parity suite | `node:test` |
| Server | Full matches through HTTP with bots and a fake clock | `node:test` |
| Agents | Recorded provider responses (no network in CI); one live smoke test behind a flag | `node:test` |
| Web | e2e on desktop and phone viewports, axe, screenshot review | Playwright |
| Load | 100 concurrent matches | k6-style script in Node |

## 9. Effort and order

About 36 agent-days end to end. Phases 0 to 4 are the critical path for the first research result (agent-only pilot) and need no humans, no ethics approval and almost no money. Phase 5 can run in parallel with phases 3 and 4 if two agent sessions are available.

## 10. Risks

| Risk | Sign | Response |
| --- | --- | --- |
| AI seats collude against the human | Agent pilot shows high AI-AI non-aggression or bloc rate | Mix model families per table; report the rate; treat as a finding |
| Balance drifts after the final deltas | Gate 1 fails | Turn the delta off behind its flag, keep the previous number, log it |
| Provider rate limits | Fallbacks rise under load | Request a tier increase; batch headless matches; spread live sessions |
| Credits are not API credits | P9.1 | Run the agent study on Haiku only |
| Scope creep in the client | Phase 5 slips | Ship the mock-up exactly; later-wave actions stay hidden behind config |
