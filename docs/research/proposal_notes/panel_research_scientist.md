# Panel position: Research Scientist (experimental social science, HCI, AI evaluation)

Sources: [OPS] experiment_ops_edge_cases.md, [CASES] case_studies.md, [DESIGN] game_design_graphics_rules.md, [HOST] hosting_and_stack.md. "Judgement" means my own reasoning, with no source behind it. I did no new web research.

**Stance.** The v0 game is good enough. The experiment around it is not yet. Every choice below protects one causal contrast, and that contrast works when only one human is online.

## 1. Game, core loop, session length

**Keep v0 "Scarcity" and freeze it for wave 1.**
- **Clean measurement.** Steal, give and guard are deterministic logged actions, so exploitation and trust need no LLM-judged labels. LLM-judged labels are where the 2025 scarcity papers broke down [CASES §2].
- **Proven paradigm.** Common-pool and public-goods structures are the best-replicated cooperation paradigm, and they replicate online [DESIGN §1; OPS §1].
- **Novelty.** The novelty is the *combination*: equal mixed seats, theft, chat and a disclosure manipulation [CASES §5]. A Mafia game would sit next to Time to Talk and DoppelBot. A bargaining game would sit next to Qian et al. [CASES §1].
- **Why not social deduction.** Hidden roles make cooperation partly unobservable, and deception labels are noisy (WOLF peer-detection AUC ≈ 0.55) [DESIGN §1].

**Loop and length.**
- **Each round:** observe, pick one action plus an optional chat line, then simultaneous resolution, with chat revealed at round end. 20 rounds.
- **Round timer:** start at 20 s, then calibrate in the pilot until human timeouts are under 5% of rounds (judgement). Short rounds also make copying the game into ChatGPT impractical [OPS §2].
- **Session:** 12–15 min in total (consent, rules, quiz, practice, a lobby of at most 90 s, about 7 min of play, survey, debrief). Longer sessions raise dropout [DESIGN §1].
- **Keep the v0 engine rule** that actor and target always witness a steal. Attribution is what makes reputation possible, and reputation moves LLM cooperation [CASES §2, CoopEval].

**Measures to pre-register (judgement):**

| Measure | Definition |
|---|---|
| Exploitation | Steal attempts per opportunity, where an opportunity is a round with the target in reach and a steal legal |
| Behavioural trust toward j | Exposure: ending a round in j's reach, not guarding, holding ≥2 food |
| Trustworthiness of j | j's steal rate per opportunity |
| Calibration | Within-human association between exposure to j and j's realised trustworthiness |

**Expected pushback.** The designer will call Scarcity thin and push for social deduction. The producer will want the ladder now. Fun drives virality, but our scale comes from agents and paid participants [DESIGN §GWAP]. *Compromise:* polish (theme, animation, sound) is unrestricted. Mechanics change only between waves, one ladder step per wave.

## 2. Graphics and avatars

- **Board and seats.** Use a flat top-down grid with identical abstract tokens. Encode each seat with an Okabe-Ito colour, a shape and a letter [DESIGN §graphics]. No faces and no robots, because appearance shifts trust [DESIGN §art].
- **Randomisation.** Randomise colour, shape and name per game, using v0's neutral name pool.
- **Labelled arm.** Show a text badge, "AI agent" or "Person", in the same slot on the token, scoreboard and chat prefix, with identical font and size. Disclose by label, never by art, so the manipulation is a single variable [DESIGN §art].
- **Blind arm.** No badge slot at all. A "?" would prime detection (judgement).

**Expected pushback.** The designer wants settler and robot characters. In wave 1, any visual difference between humans and AI leaks identity. Avatar style can become a later factor.

## 3. Rules presentation

- **Single source of truth.** One structured rules spec renders both the human rules card and tooltips and the agent prompt, with a CI diff test [DESIGN §rules]. Use identical framing text for humans and agents. One "it's a game" sentence moved GPT-4o's attacks from 83% to 17% [CASES §2].
- **Information parity, not modality parity.** The map and the agent text both come from one state JSON. Agents get no screenshots [DESIGN §vision].
- **Comprehension quiz.** It is compulsory, with 4–5 items covering steal and guard resolution, upkeep, bonus conversion and the identity rule. Allow at most 2 retries and log every attempt [OPS §4]. **Agents take the same quiz**, so their pass rate becomes a measured covariate [DESIGN §rules].
- **Practice round.** It comes before the lobby as a lock-in [OPS §1, §4]. Make it a **solo tutorial with a fixed scripted dummy**, identical across arms. Practice against stealing bots would teach priors about opponents (judgement).

## 4. Matchmaking, design, deception

**Key move.** The confirmatory experiment needs **exactly one human per game**. "One human online" becomes the design, not an edge case [OPS §1].

**Wave 1 primary design (between subjects).**
- **Format:** 1 human + 3 house LLM agents, all on the same pinned model, prompt and persona.
- **Assignment:** each human is randomised after the quiz to **Blind** or **Labelled**. The agents are identical across arms, and only the label differs.
- **Why this contrast:** it tests a live disagreement. Karpus and Ishowo-Oloko find a disclosure penalty and algorithm exploitation. Anwar & Georgalos and Mutzner find no penalty once chat exists [CASES §1, §3].
- **Agents never see labels in wave 1, in either arm.** Otherwise labelling changes agent behaviour too, and the human-side effect is confounded. Rules and action space stay equal, and only the label channel is withheld. Agent-side disclosure becomes a wave 2 factor. *Expected pushback:* the owner will invoke "structural equality". I hold this position for the confirmatory wave (judgement).
- **Deferred:** the presence-disclosed third level. It would cost a third of the sample (see §6).

**Secondary arm.**
- About 20% of games run as scheduled multi-human sessions (2H+2AI and 4H).
- They keep the blind wording truthful and its base rate credible [OPS §3], and they supply a human-human baseline and seat-level detection data.
- Randomise within each slot, and never form games from whoever happens to be online [OPS §1].

**Fallback.** If a multi-human cell is unfilled at 90 s, the human plays 1H+3AI in the same disclosure arm. Log `condition_assigned` and `condition_realised`. The disclosure contrast is unaffected because it was assigned independently (judgement).

**Backfill.** In 1H+3AI games the AI seats are the treatment, not backfill. If a human drops mid-game, an AI takes over and the event is logged as `seat_takeover`. That game is excluded from the primary analysis [OPS §1, §2]. Report the realised human:AI ratio per game, because it sets the base rate for detection [CASES §4].

**House agents only in human games.** External MCP agents have unknown prompts, so their behaviour cannot be attributed. They belong in an agent-only exploratory league (judgement, following [OPS §4]).

**Deception and IRB.**
- **Labels are never false.** Never label an AI as human. "Blind" is a truthful omission: "other players may be people, AI agents, or a mix" [OPS §3, Charness et al.].
- **Identity questions.** Agents deflect them rather than deny being AI. Code every probe [OPS §3].
- **Debrief.** Reveal the true composition and offer withdrawal [OPS §3; CASES §4].
- **Consent.** Name the LLM providers that receive chat [OPS §6].
- **No IRB of record yet.** The owner is an independent researcher. Get a collaborator's ethics committee, such as the University of Calcutta co-author's, before collecting confirmatory data. India's DPDP Act obligations remain an open gap [OPS §6].

**Expected pushback.** The producer will want open public play to count as data. Public play should count as exploratory only. Someone may propose the Ishowo-Oloko 2×2 with false labels. I refuse: Charness et al. rank it among the most deceptive techniques, and it burns the participant pool [OPS §3].

## 5. Top 10 edge cases by threat to validity

| # | Threat | Rule |
|---|---|---|
| 1 | "Human" seat actually played by an LLM or agent. About 30% LLM use in Prolific text tasks with no prevention, and an agent passed 99.8% of attention checks [OPS §2] | Direct no-AI request plus paste blocked in chat (request plus hurdle halved use). Webdriver and telemetry signals feed a pre-registered suspicion score. Report with and without flagged sessions. No-penalty self-report |
| 2 | Arm confounded with time of day or traffic | Randomise at arrival. Log assigned vs realised. Intention-to-treat analysis [OPS §1] |
| 3 | Identity leaks in the Blind arm (timing, length, style, self-disclosure, fallbacks) | Keep v0's simultaneous resolution and round-end chat. Length cap. Fixed published persona [CASES §4]. Deflect, don't deny. Measure leakage with a classifier and the detection item |
| 4 | AI timeout, 429 or parse failure produces fallback moves that look like "AI behaviour" | 8–10 s budget. Deterministic logged fallback. Exclude the game if any AI seat has more than 2 of 20 fallback rounds [OPS §2] |
| 5 | Model or prompt drift | Pinned snapshot ID and prompt hash. Any change starts a new wave [OPS §4] |
| 6 | Human AFK or dropout | 2-round grace period with logged defaults and a reconnect token, then AI takeover. Exclude from the primary analysis if the human controlled fewer than 18 rounds |
| 7 | Misunderstood rules mistaken for trust or distrust | Quiz gate, tooltips, and one in-game round with an obvious dominant action [OPS §4] |
| 8 | Repeat players who know the base rate | One confirmatory game per participant ID or fingerprint. Participant random effect [OPS §2] |
| 9 | Doubt about the cover story spreads through forums | Real share of multi-human games. Analyse the suspicion item as a moderator, never as an exclusion, because it is post-treatment (judgement) |
| 10 | Lobby attrition differs between arms | Quiz before the lobby, wait capped at 90 s, waiting time paid, attrition reported by arm [OPS §1, §5] |

Below the top 10: same-household collusion (rare with one human per game), and server restarts mid-match (exclude the game and checkpoint state) [HOST §7].

## 6. Data quality

**Logging.** v0 already logs the seed, config, `promptVersion`, controller, raw vs effective actions, and `submittedMs`. Add the following [OPS §4]:
- **Per game:** `condition_assigned`, `condition_realised`, `study_wave`, `build_sha` and `agent_config_id`.
- **Per round and seat:** `control_source` (human, default, ai_takeover or ai_fallback) and a state hash for replay.
- **Per AI call:** snapshot ID, prompt hash, sampling parameters, full input, raw output, parse success, latency, tokens and retries.
- **Client telemetry,** aggregated client-side per message: key count, compose time, paste attempts and chars/s. Also log visibility changes and `navigator.webdriver`. Aggregates are cheaper and less identifying than raw keystrokes (judgement).
- **Survey items asked per seat,** not globally: a human-or-AI guess with confidence, and trust on a 1–7 scale. v0's single trust item cannot support calibration.

**Pre-registration.** Register on OSF before collecting confirmatory data. The pilot (about 30 people) is only for timer calibration and variance components [OPS §4]. Register:
- hypotheses
- assignment and fallback rules
- exclusions
- the mixed model
- a smallest effect size of interest, so that a null result is interpretable through an equivalence test (judgement)

**Power** (my arithmetic, to be replaced by simulation from pilot data [OPS §4]):
- d = 0.35 needs about 130 per arm. d = 0.5 needs about 64 per arm.
- Recruit about 300 to end with about 260 analysable participants.
- The effective N is the number of humans, not rounds [OPS §4].

**Budget reality.**
- **Participant pay:** about 13 min at £9/hr plus a bonus comes to roughly £3–4 per person before Prolific fees, which are unverified [OPS §5]. That is about £1,000 or more for the wave.
- **Tokens:** 60 decisions × 1–3k tokens is 60–180k tokens per game, or 18–54M for 300 games [HOST §7].
- **Credits:** check whether the 10M credits are tokens or dollars before fixing N. If they fall short, trim the observation text, or run an openly labelled volunteer convenience sample.

**Exclusions** (pre-registered): games with a seat takeover, more than 2 of 20 AI fallback rounds or an infrastructure interruption; duplicate participants. The suspicion score is sensitivity-only, and timeouts are outcomes, not missing data [OPS §4].

**Chat PII.** In-game warning plus regex check; NER and regex scrub with typed placeholders before release; hashed IDs, game-relative times, tiered release; scrub agent text too [OPS §6].

**Expected pushback.** The backend engineer will resist full-context AI logging. I hold my ground: it *is* the AI-behaviour dataset, and the volume is tiny [HOST §4]. I compromise on telemetry by aggregating it.

## 7. Do NOT build yet

- **Ladder mechanics** (trade, sabotage, hidden roles), until wave 1 closes.
- **Agent screenshots** [DESIGN §vision].
- **Cross-model arena or leaderboard**, and external agents in human games.
- **Human accounts, ELO or leaderboards.** They create repeat-player effects.
- **Extra factors:** a third disclosure level, chat on/off, avatar style, and mid-game handover to an agent.
- **Engine or platform migration during a data wave.** The hosting choice belongs to infra [HOST §9]. I only require a deterministic, replayable engine that stays frozen per wave.
- **A viral "spot the AI" mode.** It is fine later as outreach [DESIGN §GWAP].

## 8. First result (3 months)

**The pre-registered label effect on exploitation:** the difference in human steal attempts per opportunity toward identical pinned LLM agents, Labelled vs Blind, reported with a 95% CI and an equivalence test.

Why this one:
- It works with one human online.
- Its outcome is deterministic.
- It arbitrates the Karpus/Ishowo-Oloko vs Anwar & Georgalos/Mutzner disagreement [CASES §3].
- Both a positive result and a null are publishable.

Secondary results from the same games: detection accuracy, stated vs behavioural trust (cf. Siu et al. [CASES §1]), and calibration.

**Fallback.** Suppose ethics approval or participant money is not secured by the end of month 1. Then deliver a Stage 1 registered report with the pilot plus an agent-only baseline: the steal rate per opportunity of the pinned model vs scripted bots, over 200+ games, which needs no human subjects.
