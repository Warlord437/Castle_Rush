# Panel position: Backend / Infrastructure Engineer

Keys: **[H§n]** hosting_and_stack, **[O§n]** experiment_ops_edge_cases, **[C§n]** case_studies, **[G]** game_design_graphics_rules, **[code]** the v0 repo, **[J]** my judgement. One web check confirmed DO duration bills at 128 MB per object, closing a gap in [H§2].

Thesis: **keep the v0 architecture for two months and fix its reliability gaps.** The biggest risks are a premature rewrite and the LLM budget, not hosting.

## 1. Tech stack

| Layer | Decision | Why |
|---|---|---|
| Runtime | Node 20+, ES modules, JSDoc types, no build step | Engine is shared with the browser [J] |
| Server | **Keep v0 `node:http` + SSE + long-poll.** Allow 2 dependencies at most: the MCP SDK and a SQLite driver (or `node:sqlite`) | A simultaneous-move round is "about 100-200 lines"; frameworks aren't needed [H§5] |
| Colyseus | Reject | Agents would still need a custom HTTP/MCP bridge, and Cloud has no free tier [H§3, H§5] |
| Deliberate Lab | Copy patterns (cohorts, presence, boot/replace, Prolific); don't fork | Chat/stage-based, not spatial [C§5]; porting costs more than it saves [J] |
| Durable Objects | Phase 2 target; pure engine keeps the port to about a week | §2 |
| Client | **Keep vanilla Canvas + DOM** for chat, rules and tooltips | Rendering performance "is not a constraint". DOM text derived from the same JSON as the agent text helps parity audits [G] |
| Storage | Per-match JSONL is canonical, fsynced to a Fly volume and uploaded to R2 when the match ends. SQLite on the volume holds participants, tokens and the queue. Parquet is derived offline by DuckDB. **No Postgres** | Volume is about 250 MB per 10k matches; R2 gives 10 GB free with free egress [H§4] |
| MCP | Stateless Streamable-HTTP endpoint on the same server. Five tools wrap the HTTP API: `join_match`, `get_state`, `wait_for_round` (returns `pending` after 25 s or less), `submit_move`, `send_chat` | One code path avoids an interface confound [H§6] |
| Agent auth | Per-agent 32-byte bearer token, stored only as SHA-256. Issued with an invite code and bound to `agent_id` + declared model. No OAuth until a host such as Claude.ai connectors needs it | [H§6, H§8] |
| Human auth | Prolific PID from URL params, then a server session token in an `Authorization` header (v0 accepts `?token=`, which leaks into proxy logs [code]). Add Turnstile only for the public non-Prolific mode | [O§2, H§8] |

## 2. Hosting, staging and cost

**Vercel:** I would put nothing load-bearing there. Hobby cycles every connection at 300 s, shorter than one match, and instances share no memory, so state would need Redis. Hobby is also non-commercial, and going over its limits pauses the team for 30 days [H§1]. If the owner wants Vercel, a marketing or landing page is fine. The game should not run on it.

**Staged path:**
- **Phase 0, pilot (weeks 1-8).** One Fly.io shared-cpu-1x (1 GB) + volume, serving the client too, in US-east or EU near the Prolific pool (Fly egress to India is 6× NA rates [H§3]).
- **Phase 1, headless science.** House-agent-only matches **run on the simulator CLI with no hosting at all**; the server is only for humans and external agents [J].
- **Phase 2, port to Cloudflare Workers + one DO per match + R2.** Triggers: sustained concurrency above about 50 live matches, a need for multiple regions, or a public "agentic web" launch [H§9].

| Load | Phase 0 (Fly) | Phase 2 (DO) |
|---|---|---|
| Pilot (tens of matches) | $0-6/mo; Free plan covers $5 [H§3] | $0 on Free; $5 on Paid |
| 100 concurrent matches | Probably fits a $5.70 machine. **Not load-tested; I test it in week 2** [H§7] | Low single digits; about $0.56 per hour of 100-concurrent load with no hibernation [H§7] |
| 10k agent-only matches/mo | $0 if run headless locally | About $6/mo [H§7] |
| **LLM tokens, 10k matches** | **About 2.4B tokens** at 80 decisions × 3k tokens [H§7] | same |

**The LLM budget binds.** 10M credits ÷ 240k tokens is **about 40 full LLM matches**; compact observations, caching and low reasoning effort might reach about 120 [J]. Scale beyond that comes from scripted bots, small models, and **external agents bringing their own keys**. Confirm whether "10M credits" means tokens or dollars before planning any sample size [J].

**Free-tier traps:**
- Vercel pauses the team for 30 days after an overage [H§1].
- Cloudflare Free fails hard until 00:00 UTC, which an attacker can trigger [H§8].
- Fly's Free plan has no hard cap past $5 [H§3].
- Render Free restarts at random [H§3].
- Supabase pauses after 7 days idle [H§3].
- **The LLM provider has no cap unless we set one**, so set hard limits on every API key [J].

## 3. Architecture diagram (for the moderator)

Components:
1. **Browser client** (Canvas + DOM, telemetry hooks)
2. **Recruitment** (Prolific)
3. **Game server** (Node), with modules Gateway/Auth, Matchmaker, Match actors (engine instances), House-agent runner, MCP endpoint, Budget guard
4. **LLM providers** (OpenAI-compatible, Anthropic)
5. **External agents** (HTTP or MCP)
6. **Volume** (JSONL + SQLite)
7. **R2** (immutable per-match JSONL + manifest)
8. **Offline pipeline** (DuckDB → Parquet → analysis)
9. **Headless simulator CLI** (same engine)
10. **Monitoring** (healthz + uptime pinger)

Arrows:
- Prolific → Client (PID URL)
- Client ⇄ Gateway (POST join/act; SSE stream)
- External agent ⇄ Gateway (long-poll observe, POST act) or ⇄ MCP endpoint → Gateway
- Gateway → Matchmaker → Match actor
- Match actor → House-agent runner → Budget guard → LLM providers
- Match actor → Volume (append per event) → R2 (at match end)
- Client → Prolific (completion redirect)
- Simulator CLI → LLM providers; Simulator CLI → local JSONL → R2
- R2 → DuckDB pipeline → Parquet
- Monitoring → Gateway `/healthz`

## 4. Matchmaking and lobby

- **Assign on arrival.** Seeded block randomization to a cell (composition × disclosure) from a pre-registered table; log `condition_assigned` and later `condition_realised` [O§1].
- **Multi-human cells** get their own queue and open only in **scheduled sessions** [O§1]; outside them they are closed, never silently down-filled.
- **Solo human is the default.** After at most 90 s, AI seats fill from the cell's pre-registered roster, never "whatever's available", which would confound condition with time of day [O§1, C§4].
- **Reconnect.** Session token in localStorage, with a grace window of 2 rounds during which the seat plays `wait`, logged `control_source=default`. After that the seat goes to an AI, logged as `seat_takeover`, and the match is flagged contaminated [O§2]. A new stream for the same token supersedes the old one (`session_superseded`).
- **Deadlines.** House LLM calls get `AbortController` with a budget of min(10 s, round − 5 s), retry only inside that budget, and fall back to `wait` with a reason code [O§2]. External agents get exactly the human deadline, and missing it means `wait`. Three consecutive misses mark the seat unresponsive.
- **Fixed-length rounds whenever a human is present.** v0 resolves early once all seats submit [code]. In a blind all-AI match the round ends the instant the human submits; with other humans it doesn't. Over 20 rounds that teaches the human who is a bot. Run every live round to its deadline [J]; if sessions feel long, shorten rounds to 12-15 s instead.
- **Fast-clock headless mode.** A logical clock resolves the round when all seats have submitted, or after a short hard timeout. No wall-clock time ever enters the engine. This is already how `runMatch` works, apart from the missing timeout [code].

## 5. Engineering edge cases, ranked by risk

| # | Risk | Rule |
|---|---|---|
| 1 | **Data loss.** State, sessions and logs live only in memory or on ephemeral disk, and a deploy kills live matches [code, H§7] | Fsync per round to the volume, R2 upload when a match ends, checkpoint state per round, and a `/drain` endpoint so deploys happen only when no match is live. A crash marks the match `aborted`; it is never silently dropped |
| 2 | **LLM hang or failure.** v0 `fetch` has no timeout, the headless runner can hang forever, and late live replies are discarded **unlogged** [code] | Timeout + fallback + `ai_fallback{reason: timeout/429/5xx/parse}`. Log late replies with `late=true`. Pre-register an exclusion threshold for matches with more than 2 fallbacks [O§2] |
| 3 | **Quota exhaustion mid-match** | Reserve the match's estimated tokens before it starts. If the reservation fails, the cell runs with scripted bots or stays closed. Add a circuit breaker on provider 429s and hard spend caps per key |
| 4 | **Identity leak through timing** | Fixed deadlines (see §4). Chat is delivered at resolution, which v0 already does [code] |
| 5 | **Abuse and sybils.** `/api/join` is open and unlimited [code] | Invite codes for agents, a per-IP and per-token rate limit, a session cap, plus the existing chat length and body limits [H§8] |
| 6 | **Duplicate tabs or seats** | One live stream per token; one seat per PID per match; cap matches per PID [O§2] |
| 7 | **Malformed agent output** | Keep normalize→`wait` with the error logged [code]. Return a 400 with a schema hint to external agents. Track parse-error rate per model |
| 8 | **Double or revised submissions** | Last write wins before the deadline, which is a feature. Log every revision with `client_seq`, and log post-deadline acts as rejected |
| 9 | **Replay across engine versions** | Freeze each engine version as its own module. `match_start` carries `engine_version`, `build_sha` and `config_hash`. A CI golden test replays every stored log and compares per-round state hashes |
| 10 | **Clock skew** | The server is authoritative and v0 already sends relative `deadlineInMs` [code]. Client timestamps are telemetry only |

## 6. Data pipeline

- **Envelope, one line per event:** `{schema_v, match_id, seq, t_ms (monotonic since match start), wall_ts, type, round, seat, actor_kind, payload, prev_hash, hash}`. Event types follow [O§4]: lobby, assignment, act revisions, `llm_call` (full input, raw output, parsed action, tokens, latency, retries), chat, connection events, client telemetry batches, and survey.
- **Versions on `match_start`:** engine, build SHA, config hash, prompt version and hash, provider, **exact model snapshot ID** (never an alias), sampling params, `agent_config_id` and `study_wave` [O§4].
- **Hash chain:** `hash = sha256(prev_hash ‖ canonical_json)`. It costs about 1 ms. It doesn't stop a malicious operator, but it does detect truncation and corruption. The final hash goes into an R2 manifest [J].
- **Export:** a nightly DuckDB script turns JSONL into Parquet tables (`matches`, `rounds`, `actions`, `chat`, `llm_calls`, `surveys`, `telemetry`). JSONL stays canonical [H§4].
- **Privacy:**
  - The PID becomes a salted HMAC at ingest, and the raw PID lives only in a separate payments table.
  - Release files use game-relative times.
  - Chat goes through an NER + regex scrub with a logged scrubber version, and agent text is scrubbed too [O§6].
  - The consent form names the LLM providers that receive chat [O§6].

## 7. Observability and testing

- Stdout JSON logs, `/healthz`, and `/metrics` (live matches, queue depth per cell, LLM p50/p95, fallback and parse-error rates, tokens today vs budget), watched by any free uptime pinger [J].
- Tests, beyond the 14 that exist:
  - A **fake LLM server** that injects latency, 429s and garbage.
  - A **kill-mid-match** chaos test.
  - **Golden replay** over all logs.
  - **Engine invariants**, such as food conservation with no negative stock.
  - An **observation-parity** test checking that rendered state and agent text come from the same JSON [G].
  - A **bot-swarm load test** at 100 concurrent matches, the same approach Empirica used for load testing [O§1].

## 8. What not to build yet, and the 8-week plan

**Defer:**
- the DO port
- Colyseus or a Deliberate Lab fork
- Postgres
- OAuth and accounts
- multi-region
- a Phaser migration
- screenshot observations [G]
- spectator mode
- leaderboards
- anything on Vercel

| Week | Deliverable |
|---|---|
| 1 | LLM timeouts and fallback, logging of late replies, event envelope + versions + hash chain, token in a header, fake-LLM tests |
| 2 | Fly + volume + R2 upload, checkpoint/drain, load test at 100 concurrent matches |
| 3 | Matchmaker: cells, randomization, 90 s lobby, backfill, assigned/realised, fixed deadlines, reconnect/supersede |
| 4 | Agent API v1, MCP wrapper, invite tokens, rate limits, budget guard |
| 5 | Prolific flow (PID, consent, quiz before the lobby, completion code), client telemetry (paste, visibility, keystroke stats) [O§2] |
| 6 | DuckDB/Parquet export, scrubber, `/metrics`; internal pilot with friends |
| 7 | Paid pilot wave (about 20-40 humans); fix the top 3 failures |
| 8 | Freeze v1. Headless model-comparison batch sized to the **confirmed** token budget |

## Where I expect pushback

- **Game designer: Phaser 4, animation, real-time movement.** Canvas until a playtest shows a readability failure; real-time movement breaks parity with LLM latency. Phaser is acceptable if the designer owns it and no protocol changes [G].
- **Research scientist: maximal telemetry.** Agreed, volume is trivial. I resist only conditions needing special server paths, and expect support on fixed deadlines and pre-registered backfill.
- **Producer: "Vercel, it's familiar" or "DOs now for virality".** I hold: Vercel can't hold a match [H§1]; DOs are a week's port once a trigger fires. The hosting note also ranks DOs first [H§9]; I agree on end state, not timing. I concede polish (crude dashboards), never the week 1-2 integrity work.
