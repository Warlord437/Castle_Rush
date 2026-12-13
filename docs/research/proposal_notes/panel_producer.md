# Panel position: Game Producer (scope, schedule, budget, risk)

Source keys: [H] hosting_and_stack.md, [C] case_studies.md, [O] experiment_ops_edge_cases.md, [G] game_design_graphics_rules.md, [W] web check of Prolific's pricing help page (dated 9 Oct 2026). Anything marked *(judgement)* has no source behind it.

## Thesis

This is one person with about $20 of usable credit, working in short cycles. The single milestone is that anyone can open a live URL, watch a replay and see one real agent-only result. Agent-only research needs no IRB, no partner and no participant money, so it is the only critical path that depends on nobody else. Human studies start once a lab signs on.

**Where I expect pushback:**
- **Designer (wants polish).** I hold on art. [G] itself recommends flat, identical, abstract tokens as the most research-neutral choice. I concede comprehension aids: a worked example round, per-action tooltips and the Okabe-Ito palette, because confused players produce bad data [G][O].
- **Scientist (wants rigour).** I concede everything cheap that must exist before the first data point: frozen model snapshots, provenance logging, a seeded RNG, replay hashes and pre-registration [O §4]. I hold on design size: 2 cells in the pilot, and no 3×2×2 design until it is funded.
- **Engineer (wants a rewrite).** I hold. Fly.io Free runs the v0 Node server unchanged [H §3, §9]. The only refactor funded now is extracting a pure `resolveRound` reducer, because the replay gate depends on it [H §5].

## 1. Scope

**MVP (in):**
- The v0 core: gather, give, steal, guard, upkeep and chat over 20 rounds with 4 seats.
- **One human plus 3 agents as the default match.**
- The HTTP agent API, with MCP as a thin wrapper over the same code path [H §6].
- An append-only log with `rng_seed`, `build_sha` and per-round state hashes.
- Per-call AI provenance: snapshot ID, prompt hash, tokens, latency and a fallback flag [O §4].
- A deterministic deadline fallback [O §2].
- A replay viewer.
- The survey plus a "which players were AI?" item [C §4].

**Out:** new mechanics, accounts, leaderboards, public matchmaking, art upgrades and vision input for agents.

**Ladder order.** Nobody climbs a rung until Study 2 data is frozen *(judgement)*.

| Rung | Content | Why |
|---|---|---|
| L0 | The current core | — |
| L1 | Toggles only, no new mechanics: disclosure, chat on/off, game framing, reputation display | Framing and structural mechanisms move LLM cooperation from about 0.07 to about 0.80 [C §2]; chat on/off is cheap [G] |
| L2 | Trade | — |
| L3 | Public goods with sabotage | — |
| L4 | Hidden roles | Richest deception data, but the noisiest measurement [G] |

## 2. Roadmap and gates

| Phase | Dates | Work | Go/no-go criterion |
|---|---|---|---|
| 0. Pitch-ready v0 | 7–19 Dec 2026 | Deploy on Fly Free; extract the reducer and seeded RNG; replay test; provenance logging [H §9] | **100 agent-only matches with 0 replay mismatches and 0 crashes.** 3 consecutive friend playtests (1 human + 3 agents) finish. Measured cost per match is at most 2× the estimate |
| 1. Study 0, agent-only | 20 Dec–15 Jan | **Applications first; game work capped at 8 h/week** *(judgement)*. 2 models × game framing on/off | 500 matches. ≥95% of agent turns parse with no fallback. Spend ≤$20. One chart ready for the deck |
| 2. Partner and human-ready build | 16 Jan–15 Mar 2027 | Pitch 8–10 faculty. Lobby with a ≤90 s wait and randomisation on arrival [O §1]. Consent and debrief. Comprehension quiz before the lobby [O §4]. Telemetry and paste block [O §2] | **Written partner commitment and an IRB submission.** 20 unpaid usability sessions with ≥90% completion, ≥80% quiz pass and 0 data loss. **No-go:** stay agent-only and post Study 0 as a preprint |
| 3. Paid pilot | 16 Mar–30 Apr | N=60 on Prolific, blind vs disclosed | IRB approval and OSF pre-registration in place before the first participant. ≥85% of quiz-passers complete. ≤5% of games have more than 2 fallback rounds. 0 replay mismatches. ≤$7 per usable participant. A simulation-based power analysis [O §4] fits the Study 2 budget |
| 4. Study 2 | May–Aug 2027 | 2×2 solo-human cells plus scheduled mixed sessions | Starts only once $5k is committed. Done when the target N is reached and the data are frozen |
| 5. Scale | Sep 2027+ | L1, then L2; public agent API. Port to Durable Objects only if sustained concurrency exceeds about 50 matches | *(judgement)* |

Interviews will likely run from February to March *(judgement)*, so the Phase 0 URL stays frozen and live until April.

## 3. Budget

**Tokens per all-agent match.** 4 agents × 20 turns comes to 36,000 input and 6,400 output tokens.

| | Haiku 5.5 | GPT-6 Astra |
|---|---|---|
| Baseline (450 input tokens per turn) | **$0.0068** | **$0.68** |
| Stress (3k input tokens per turn, chat history included [H §7E]) | $0.027 | $2.72 |
| Matches funded by $20 of Claude credit (baseline / stress) | ~2,900 / ~730 | — |
| Matches funded by 10M Astra tokens, *if* they are API credits | — | ~235 / ~40 |

Astra costs 100 times as much as Haiku, and ChatGPT workspace credits do not pay for API calls. **Haiku is the workhorse.** A frontier model is a small comparison arm only. Verify what the Astra credits actually are on 8 Dec. Hosting costs $0–6 a month, which is noise next to tokens [H §7].

**Participants.**
- Base: a 15-minute listed session at $12/h is $3.00. Add an average bonus of $1.50 [O §5].
- Prolific fee: **33.3% for academic accounts** (an institutional email is required) or 42.857% for corporate ones. The fee also applies to bonuses, and VAT may apply to the fee [W].
- Total: **$6.00 per participant** with a partner, $6.43 without one.
- Waiting time is paid at ≥$0.14 per minute [O §1].

**IRB.** $0 through a partner. An unaffiliated person cannot realistically be the PI of record *(judgement)*.

| Line | Pilot | Study 2 |
|---|---|---|
| Participants | 60 × $6 = $360 | 400 solo × $6 = $2,400, plus 80 people in scheduled mixed games × $7.33 = $590 |
| Buffer (20%: quiz failures, partial pay, VAT) | $70 | $600 |
| LLM | ~$60 | $350 (baseline) to $1,300 (stress) |
| Hosting | $0–10 | ~$30 |
| **Total** | **≈$500** | **≈$4,000–5,000 (ask for $5k)** |

Study 0 costs **≤$20**, taken from the existing Claude credit.

## 4. Player acquisition

| Source | Role | Notes |
|---|---|---|
| **Prolific** | Primary sample | Fast, with known costs. It provides no matching software, so waiting must be paid. About 30% of participants use LLMs when nothing stops them [O §1, §2] |
| **University pool** | Replication | Free, but needs the partner and runs on the term calendar. Shared campus context may aid detection [C §4] |
| **Public web** | Outreach only | Human or Not's 2-minute format reached 1.5M users [C §4], but consent, bots and sample control rule it out as the main study |

**Why one human plus agents is the default.** Only 53% of online 4-person groups finished intact. Dropout clustered in lobbies and cascaded from one leaver to the next [O §1]. Filling seats with AI removes matching as a dependency. Blind cells stay honest with the wording "other players may be people, AI or a mix" [O §3].

**Getting simultaneous humans.**
- Use pre-announced **scheduled sessions**, launched in the target time zone's afternoon or evening.
- Oversubscribe by about 30% *(judgement)*.
- Pre-register a ≤90 s wait and the fallback rule.
- Log `condition_assigned` vs `condition_realised` for every match [O §1].
- Keep real human-human games in the blind arm, or "might be human" loses credibility [O §3].

## 5. Top 10 risks

| # | Risk | Likelihood / impact | Action |
|---|---|---|---|
| 1 | Applications crowd out the build | H/H | Freeze the demo on 19 Dec; 8 h/week cap |
| 2 | No partner, so no IRB | M/H | Keep the agent-only path running; pitch 8–10 faculty; try existing academic collaborators first |
| 3 | Astra credits are not API credits | H/M | Verify on day 1; default to Haiku |
| 4 | Context growth blows up token cost | M/M | Cap context; meter cost per match; kill-switch |
| 5 | Scope creep from a solo builder with AI assistants | H/H | Every feature must unblock a gate |
| 6 | Humans outsource play to LLMs, or bots pose as participants | M/H | Paste block plus a direct request; telemetry; pre-registered suspicion score [O §2] |
| 7 | Identity leaks in the blind condition | H/H | Latency jitter, length cap, fixed persona [C §4] |
| 8 | Host restart or pause during a session | M/H | Use Fly, not Vercel or Render [H §1, §3]; no deploys during sessions |
| 9 | Model snapshot drift | M/M | Pin snapshot IDs; any change starts a new labelled wave [O §4] |
| 10 | Privacy and ethics: chat PII, third-party APIs | M/H | Name providers in consent; scrub before release; never label an AI as human [O §3, §6] |

Novelty holds only as a *combination*. Deliberate Lab, Survival Games and Time to Talk each cover part of it [C §5], so re-run the search before pitching.

## 6. Team and partners

| Party | Provides |
|---|---|
| **Lab** | PI of record and IRB; the academic Prolific rate; a participant pool; $5k; design review; co-authorship |
| **Owner** | The running platform and its operations; the agent harness and provenance pipeline; the Study 0 data; running sessions; first-pass analysis and drafts |

Spend half a day checking Deliberate Lab's patterns before building the lobby and Prolific integration [C §5].

## 7. The pitch

**One sentence.** *Frontier Outpost is an open, near-zero-cost testbed where humans and LLM agents play the same scarce-resource game from identical seats, so trust, exploitation and AI detection are measured from deterministic, replayable actions rather than LLM-judged labels.*

**Proof points.**
1. **It runs.** It is live, with 100+ matches and 0 replay mismatches.
2. **It has produced a first result.** Steal and give rates by model × framing.
3. **It is affordable.** About $0.007 per agent match, $6 per participant, and Study 2 for under $5k.

**Slides.**
1. Title, the one-liner and a QR code to the demo.
2. The gap: the conflicting disclosure-penalty results [C §1], and the absence of any equal-seat multi-human, multi-LLM study with theft [C §5].
3. The game: one state JSON, shown as a map to humans and as text to agents [G].
4. A 60-second demo and a replay.
5. The Study 0 chart and the data-quality guarantees.
6. The design: solo-human default, honest blind condition, pilot, then Study 2.
7. Gates, timeline and budget.
8. The ask: the partnership split.

## 8. What not to build yet

- The Durable Objects rewrite.
- Vercel as the game server.
- Phaser sprites or animation.
- Screenshot observations for agents (text beats vision [G]).
- Ladder rungs L2–L4.
- Accounts, leaderboards and public matchmaking.
- MCP OAuth (bearer tokens are enough [H §6]).
- Mobile UI.
- A viral "spot the AI" mode.
- ML bot detectors.
- Multi-region hosting.
- More than one persona per condition.
