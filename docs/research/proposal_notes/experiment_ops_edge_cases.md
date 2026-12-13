# Experiment Operations, Critical Edge Cases and Data Quality for Mixed Human–AI Multiplayer Experiments (Frontier Outpost)

Scope: running Frontier Outpost (4 seats, 20 rounds of about 15 to 20 s, chat, humans and LLM agents as equal players, blind vs disclosed identity, often only one human online) as a high-quality online behavioural experiment. Research date: 7 Dec 2026. Source dates noted inline. Items marked "(not verified this session)" come from background knowledge and should be checked before citing.

## 1. Platforms and patterns for synchronous multiplayer experiments: lobbies, timeouts, dropouts, seat-filling, typical attrition

### Takeaway
The benchmark attrition figure for live online group experiments is still Arechar, Gächter & Molleman (2018): about 18% of participants who started interacting dropped out, and only 53% of 4-person groups finished intact. Every major framework (oTree, Empirica, Gorilla, Prolific itself) leaves dropout policy to the researcher. The standard tools are arrival-time grouping, wait-page timeouts with a solo fallback, heartbeat/reconnect, and a "dropout flag plus default action" bot. Prolific requires you to pay for waiting time and forbids rejecting unmatched people.

### Cited Findings
**Attrition benchmark (Arechar, Gächter & Molleman, *Experimental Economics* 2018; 4-person public goods game, MTurk)**
- 84 of 248 online participants who started the interaction phase dropped out at some point (about 18%). Only 53% of groups finished with all four members. — [Arechar et al. 2018, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Dropout clustered in the waiting rooms before periods 1 and 11. One dropout raised the hazard of further dropouts in the same group ("cascading inattention"), and the effect was large and significant. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Dropout did not differ by treatment, contributions or earnings, so the authors judged attrition exogenous. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- 83.2% of those who reached the comprehension questions solved them. Of those, 89% were matched into a group of four. The other 11% were paid the participation fee. Recruitment window: 20 min. Time allotted: 45 min. The first 50 of 100 slots filled within 5 min. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Lobby design: an on-screen countdown. At zero, participants could wait 2 more minutes or leave with the $1 fee. People who failed to decide in time were removed without payment. When a member dropped, the rest were notified and continued as a smaller group, but incomplete-group data were excluded from the main analysis. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- The authors **rejected bots, random decisions or replayed past decisions** as substitutes for absent players because these threaten internal validity and raise deception concerns. They also rejected terminating the whole group on one dropout because it would damage the experimenter's reputation. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Costs: online show-up fee $1 vs $10 in the lab. Average online earnings were about $6.69 vs $20.02 in the lab. Cost per usable 4-person group was $47.32 online vs $80.08 in the lab. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Data quality: cooperation dynamics replicated the lab. Online contributions without punishment were higher (12.52 vs 8.30, p=0.003) and punishment was less frequent (0.072 vs 0.167). The authors call online data "adequate and reliable", with attrition as the main caveat. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Recommendations: say up front that the task is live interaction with real people, keep instructions short, make comprehension questions compulsory, show how many players are still awaited with a countdown, notify the group of dropouts and let it continue, require a high approval rate (they used ≥90%), pay a relatively large flat fee, and pay promptly. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)

**oTree (current docs)**
- `group_by_arrival_time = True` on the first WaitPage groups players in arrival order. It "can only be used if the wait page is the first page in page_sequence". The docs recommend a consent app before it, so people who opt out never reach grouping. — [oTree docs: wait pages](https://otree.readthedocs.io/en/master/_sources/multiplayer/waitpages.rst.txt)
- Since v60, inactive participants are asked whether they are still there and moved to an "inactive" page if they don't respond. Only players with an active (green-dot) status are grouped. — [oTree docs](https://otree.readthedocs.io/en/master/_sources/multiplayer/waitpages.rst.txt)
- Solo-fallback pattern: record `time.time()` in a participant field. A `waiting_too_long(player)` check (example: >5×60 s) inside `group_by_arrival_time_method` returns `[player]` as a single-player group. This works because the wait page refreshes once or twice a minute. — [oTree docs](https://otree.readthedocs.io/en/master/_sources/multiplayer/waitpages.rst.txt)
- Dropout pattern: set `participant.is_dropout = False` at session creation. `get_timeout_seconds` returns 1 s if the player is a dropout, else a normal timeout. In `before_next_page`, if `timeout_happened`, write a default decision and set `is_dropout = True`. In effect this is an automatic "default bot" replacing the dropout. oTree also recommends putting a single-player "lock-in" effort task before grouping, because committed participants drop out less. — [oTree docs](https://otree.readthedocs.io/en/master/_sources/multiplayer/waitpages.rst.txt); see also [oTree timeouts](https://otree.readthedocs.io/en/latest/timeouts.html)

**Empirica (Almaatouq et al. 2021, *Behavior Research Methods*)**
- A lobby starts a game when criteria are met, such as a set number of simultaneously connected participants, using parameters set in the admin GUI. — [Almaatouq et al. 2021, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8516782)
- A heartbeat ping detects unresponsive clients. On disconnect, the client tries to reconnect using a session ID in local storage. On a dropout the developer can continue without the player, cancel the game, pause (listed as a future feature in the paper), or apply custom logic. — [Almaatouq et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8516782)
- A bot API can simulate whole experiments under all treatments and create artificial players. It was used for load and latency testing (Detective Game, teams of 20, up to 320 per block). — [Almaatouq et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8516782)
- Data is scoped to game / player / round / stage (and combinations such as player.round), with get/set/append/log accessors. Exports omit external IDs (e.g., Turk IDs) by default. Recruitment is not included and must be supplied by the researcher. — [Almaatouq et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8516782)

**Prolific (help page dated 23 Oct 2026)**
- Prolific provides no matching or interaction software. The researcher's external platform must handle waiting rooms, pairing and disconnects. — [Prolific: Can I run dyadic studies?](https://researcher-help.prolific.com/en/articles/445177-can-i-run-dyadic-studies-on-prolific)
- Include waiting time in the estimated duration and reward (example: a 20-min task plus up to 10 min of waiting means listing it as 30 min). Unmatched participants who waited must get partial pay of at least £0.10/$0.14 per minute waited. "Matching failure is not a valid reason to reject." In multi-stage studies, pay each stage even if the partner doesn't continue. — [Prolific](https://researcher-help.prolific.com/en/articles/445177-can-i-run-dyadic-studies-on-prolific)
- Explain the matching process, maximum wait and partial reward before the study starts. Matching is first-come, first-served. Launch in the afternoon or early evening of the target time zone. Generally only one participant per household per study. Collecting PII requires Prolific's prior approval. — [Prolific](https://researcher-help.prolific.com/en/articles/445177-can-i-run-dyadic-studies-on-prolific)

**Gorilla**
- Gorilla provides a "Lobby" block that matches participants in a virtual waiting room. Its marketing page gives no detail on timeouts, dropouts or bot seat-filling and refers to support docs. — [Gorilla Multiplayer](https://gorilla.sc/multiplayer)

### Inferences
- **Recommended Frontier Outpost lobby design.** Treat "only one human online" as the default case, not an edge case. Use arrival-time grouping with a short, pre-registered maximum wait (for example 60 to 120 s, to keep paid waiting cheap). Fill any remaining seats with AI agents according to a pre-specified, randomised assignment rule. Never fill seats with whatever happens to be available, because then condition is confounded with time of day and traffic. Concretely: randomise each arriving human to a condition (all-AI, mixed, all-human; blind or disclosed) at arrival. If the drawn condition needs more humans than are waiting when the wait ends, record a `condition_assigned` vs `condition_realised` mismatch. Either fall back by a pre-registered rule or analyse by intention-to-treat. Conditions that need 2 to 4 humans will be under-filled, so plan scheduled "sessions" (pre-announced time slots) for those cells rather than relying on organic arrivals.
- The 20 × 15–20 s design (about 5 to 7 min of play) is much shorter than Arechar's 45-min session, so in-game dropout should be lower. The lobby is where losses concentrate, so keep lobby time short and put the comprehension quiz before the lobby as a "lock-in" (oTree's advice).
- Arechar's cascading-dropout finding means that in human–human cells one dropout raises the risk of more. Replacing a dropped human with an AI agent mid-game changes the treatment (a human group becomes a mixed group). Flag such games as "contaminated" and analyse them separately, or exclude them by a pre-registered rule. Don't silently pool them. If a human drops, the replacement should be an explicitly logged `seat_takeover` event.

### Gaps
- No primary source found this session for nodeGame, LabintheWild or Empirica v2's current docs on lobby parameters. (From background knowledge, not verified this session: Empirica v2 lobby configs have a timeout with "fail" vs "ignore" strategies and an extension count. Check docs.empirica.ly.)
- No 2023–2026 attrition benchmark for Prolific (as opposed to MTurk) group games was found. The Arechar figure is from MTurk, 2015–2017.
- No source found reporting typical bot seat-filling rates in published human–AI game studies.

## 2. Matchmaking and integrity edge cases (single human, leave/rejoin, slow or failed AI, duplicates, collusion, multi-tab, scripted "humans", humans using LLMs, fraud)

### Takeaway
The biggest data-integrity threat in 2026 is not dropouts but humans outsourcing play to LLMs, or full AI agents posing as participants. Measured LLM use in text tasks on crowd platforms is about 30 to 35% when nothing is done to prevent it. An autonomous agent passed 99.8% of survey attention checks. Prolific now offers LLM and bot "authenticity checks", but only for Qualtrics, LimeSurvey and Pavlovia, so a custom game must build its own behavioural telemetry.

### Cited Findings
**Humans using LLMs (crowd platforms)**
- Veselovsky et al. (EPFL, Prolific, Microsoft Research; data July 2023, arXiv 2310.15683) studied Prolific summarisation of medical abstracts. With no instructions about LLMs, about 30% of summaries were LLM-generated (classify-and-count 33.3%, 95% CI 25.9–40.1%). In copy-paste cases, 55% were flagged as synthetic vs 9% without copying. — [Veselovsky et al. 2023](https://ar5iv.labs.arxiv.org/html/2310.15683)
- Prevention (n=720, 3×3 design): no intervention 27.6%. A direct request not to use LLMs alone gave 24.0%. Showing text as an image alone gave 21.5%. Disabling copy-paste alone gave 24.1%. A direct request plus a hurdle gave about 16%, roughly half. An indirect request had no significant effect (p=0.38). A direct request also lowered keyword retention among human-labelled summaries by 6.2% (p=0.009), so prevention may cost some quality. Younger workers used LLMs more. — [Veselovsky et al. 2023](https://ar5iv.labs.arxiv.org/html/2310.15683)
- Discrepancy note: the frequently quoted "33–46%" is from the earlier Veselovsky et al. MTurk study (June 2023, arXiv 2306.07899, "Artificial Artificial Artificial Intelligence") (not verified this session). The Prolific follow-up gives about 30 to 35%. A 2026 survey paper summarises Veselovsky as "30–40%". — [Velutharambath et al. 2026](https://arxiv.org/html/2606.04924)
- Zhang et al. (2025): 34% of Prolific participants self-reported using LLMs for open-ended questions (as cited by Velutharambath et al. 2026). — [Velutharambath et al. 2026](https://arxiv.org/html/2606.04924)
- Researcher survey (Velutharambath et al., arXiv June 2026; fielded Aug 2025–Mar 2026, n=155). 44% of those running free-text crowdsourcing studies had seen LLM-generated responses, rising to 60% among those with more than 5 years' experience. Detection signals: AI-like style 63.6%, unusually fast completion 63.6%, generic fluency 43.2%, cross-worker similarity 31.8%, markup 31.8%. Automated detectors were used by only 11.4%, and the authors say no reliable automated detector exists. — [Velutharambath et al. 2026](https://arxiv.org/html/2606.04924)
- Countermeasures used in that survey: warnings 67.7%, attention checks 61.3%, disabled copy-paste 32.3%, CAPTCHA 19.4%. After detection: 56.8% excluded the data, 27.3% kept it with a flag, and 25% analysed it separately. — [Velutharambath et al. 2026](https://arxiv.org/html/2606.04924)

**Autonomous AI agents posing as participants**
- Westwood (Dartmouth), *PNAS*, Nov 2025, "The Potential Existential Threat of Large Language Models to Online Survey Research" (DOI 10.1073/pnas.2518075122). An "autonomous synthetic respondent" driven by a 500-word prompt passed attention checks 99.8% of the time across 43,000 tests and made zero errors on logic puzzles. Every AI-detection method tested failed to flag it. It cost about $0.05 per response vs about $1.50 paid to a human. — [EurekAlert/Dartmouth release, 17 Nov 2025](https://www.eurekalert.org/news-releases/1106172)

**Prolific's platform controls (as of Feb 2026)**
- The LLM authenticity check (May 2025) targets humans pasting AI text into free-text answers. It uses more than 15 behaviours such as copy-paste and tab-switching, with reported 98.7% precision and a 0.6% false-positive rate (no recall reported). The bot authenticity check (Feb 2026) targets automated environments. It reported 100% sensitivity and specificity, but on an internal test of only 125 humans and 125 agent runs. Both are available only for Qualtrics, LimeSurvey and Pavlovia. Prolific says Westwood's paper does not show agents are currently flooding panels. — [Prolific, 4 Feb 2026](https://www.prolific.com/resources/authenticity-checks-how-we-tested-the-most-accurate-method-for-identifying-agentic-ai); [Prolific: What are authenticity checks](https://researcher-help.prolific.com/en/articles/445144-what-are-authenticity-checks)

**Duplicates, households, collusion**
- Arechar et al. blocked repeat participation by logging IPs and using third-party exclusion software. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Prolific generally allows one participant per household per study. — [Prolific](https://researcher-help.prolific.com/en/articles/445177-can-i-run-dyadic-studies-on-prolific)

### Inferences (concrete recommendations)
- **Instrument the game client as a behavioural authenticity check**, because Prolific's checks don't cover custom web games. Log `visibilitychange`/blur (tab switches), paste events in chat (with paste length), keystroke timing per chat message (inter-key intervals, time from first key to send), chars-per-second, mouse/pointer activity, and per-round reaction times. Treat "chat message appears with no keystrokes" and "chat typed faster than about 15 to 20 chars/s" as flags. Disable paste into chat, which fits the Veselovsky evidence that hurdles plus a direct request halve LLM use. Add a direct, explicit request not to use AI tools, plus an honesty self-report at the end with no penalty for honest answers.
- Rounds of 15 to 20 s are a natural defence: copying game state into ChatGPT and back is hard within the deadline. The risk shifts to chat content, so focus detection there, plus a screen-reader or agent check (no pointer movement, uniform timings).
- **Scripted "human" driven by an agent.** Require Prolific ID entry from URL params only. Run a one-shot interactive pre-game check that agents find awkward (a drag task, a canvas-rendered instruction). Log the WebDriver flag (`navigator.webdriver`), headless hints and the user agent. No single signal is decisive, so combine them into a pre-registered suspicion score and analyse with and without flagged sessions.
- **Multiple tabs or same person in multiple seats.** Enforce one active WebSocket per participant ID server-side (new connection kicks the old one, logged as `session_superseded`). Block the same participant ID or device fingerprint from occupying two seats in one game. Cap the number of games per participant ID (for example 1 for the primary study, or a pre-registered maximum for repeated-play designs), and model a participant random effect.
- **Collusion or same household in one game.** Hash IP and /24 subnet plus a fingerprint and never co-match flagged pairs. Because the main case is one human per game, collusion risk is low except in human–human cells.
- **Human leaves or reconnects.** Use a grace window (for example 1 to 2 rounds, about 30 to 40 s) where the seat plays a logged default action. Allow reconnect within the window via a session token (Empirica-style). After the window, either end the game for that human and pay pro rata, or let an AI take over the seat. Log every second the seat was not under human control (`control_source` = human/default/ai_takeover per round).
- **AI agent misses the deadline, API failure or rate limit.** Never let the game wait for the LLM. Set a hard per-turn budget below the round length (for example 8 to 10 s). On a timeout use a deterministic fallback action, logged as `ai_fallback=true` with the reason (timeout / 429 / 5xx / parse error). Retry with jittered backoff only within the budget. Pre-warm connections and keep a secondary model or provider configured but recorded. Fallback actions must not be visibly distinguishable from normal play in blind conditions (for example a consistent artificial think-time), or the blind condition leaks. Too many fallbacks in a game (for example >2 of 20 rounds) should mark the game for exclusion under a pre-registered rule.
- **Response latency as an identity cue.** In blind conditions LLM agents may reply with tell-tale timing, either instant or uniformly slow. Add humanlike latency jitter drawn from the empirical human RT distribution in pilot data, and pre-register it as part of the agent "policy".

### Gaps
- No published prevalence estimate was found for LLM use in **real-time** games (as opposed to text tasks or surveys). It is plausibly lower given time pressure, but that is unmeasured.
- No validated detector was found for LLM-assisted chat in synchronous games.
- No source checked on Prolific ID verification or device-duplication controls (Prolific links a "100% Human Guarantee" page without detail).

## 3. Deception and disclosure: telling participants opponents may be AI; bots presented as "other participants"; debriefing; credible blind conditions

### Takeaway
Experimental economics has a strong no-deception norm, enforced by journals and labs. Telling people they face "other participants" when they face bots is the textbook case of deception, and Charness et al. classify confederates and computers as "the most deceptive techniques". Psychology tolerates it with debriefing. The defensible design for Frontier Outpost is truthful but non-specific disclosure ("other players may be humans or AI agents") plus a full debrief, which avoids commission-type deception while keeping identity blind.

### Cited Findings
- Charness, Samek & van de Ven (*Experimental Economics* 25(2), 2022) surveyed about 756 researchers and 445 students. Among seven scenarios, using "confederates or computers that do not operate of their own volition" while participants "are led to believe that they are interacting with another participant like themselves" ranks with misinterpretation as "the most deceptive techniques". — [Charness et al. 2022](https://www.cambridge.org/core/product/B92D3DCAA5CDAB1357D49B7443244E50/core-reader)
- There is "some agreement" that explicit misinformation (commission) is deceptive while omission may not be. Krawczyk's earlier survey found false statements judged worse than omission. — [Charness et al. 2022](https://www.cambridge.org/core/product/B92D3DCAA5CDAB1357D49B7443244E50/core-reader)
- Researchers rated deception more unethical than students did (mean 4.68 vs 2.75 on a 1–7 scale), and European researchers more than North American ones (4.88 vs 4.31). About one-third rated loss of experimenter credibility a "very serious problem". 75% of students said they would participate as often or more after learning they had been deceived. — [Charness et al. 2022](https://www.cambridge.org/core/product/B92D3DCAA5CDAB1357D49B7443244E50/core-reader)
- Economics has a strong anti-deception norm reflected in journal policy, while psychology has long used deception. Psychologists are less bothered by it than economists (Krasnow et al.). Cooper's conditions for acceptable deception include adequate debriefing about it afterwards. — [Charness et al. 2022](https://www.cambridge.org/core/product/B92D3DCAA5CDAB1357D49B7443244E50/core-reader)
- Arechar et al. rejected bots as stand-ins for absent players partly on deception grounds. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Related source (not fetched this session): "Bots as Virtual Confederates: Design and Ethics" (arXiv 1611.00447) discusses the ethics of bots as confederates. — [arXiv 1611.00447](https://arxiv.org/pdf/1611.00447)

### Inferences (concrete recommendations)
- **Blind condition, done honestly.** In consent and instructions, state truthfully that "the other players in your game may be other people, AI agents, or a mix, and you will not be told which during the game". This is an omission of identity, not a false statement, so it falls on the more acceptable side of the omission/commission line in Charness et al. It also lets you randomise all-AI games without lying, which solves the "only one human online" problem in blind cells.
- **Disclosed condition.** Show true labels ("Player 2 – AI agent"). Never mislabel an AI as human. That would be commission-type deception, would likely bar publication in economics venues, and needs a full IRB deception waiver.
- **Base-rate credibility.** If almost every blind game turns out all-AI, savvy participants (and forums) will learn this. Keep a real and documented share of human–human and mixed games in the blind arm via scheduled sessions, and measure perceived identity with a post-game "which players were human?" item with confidence. That item doubles as a manipulation check and as a primary outcome (human/AI discrimination).
- **Debrief.** After play, reveal the actual composition of the participant's game, explain why identity was hidden, offer withdrawal of data, and provide a contact. Prolific's honesty-oriented community means a debrief also protects the subject pool for later studies.
- **Avoid "AI pretending to be human" in chat.** If agents are prompted to deny being AI when asked, that is active deception by the experiment. Pre-register the agent instruction. The safer choice for the blind arm is to tell agents to deflect identity questions ("Let's focus on the game") rather than lie, and to log every identity-probing message as a coded event.
- Prolific also forbids rejecting participants for matching failures, so a failed blind match cannot be turned into an all-AI game without honest disclosure unless the consent already allowed it.

### Gaps
- No specific US IRB (OHRP) or EU guidance from 2024–2026 on disclosing AI opponents in games was retrieved this session. Search for institutional guidance on "AI agents as research confederates".
- No data found on how often participants in blind human–AI games suspect all-AI matches, or on how disclosure wording changes behaviour.

## 4. Data quality: comprehension and attention checks, pre-registration, power for multilevel game data, logging and replay, versioning, exclusions, missing data, AI-agent provenance

### Takeaway
Use the proven sequence: compulsory comprehension quiz, then a single-player lock-in, then the lobby. Log everything as an append-only event stream with server timestamps. Pin and record every AI-agent parameter per seat and per turn, because model or prompt drift would contaminate "AI behaviour" data. Classic attention checks offer little protection against LLM agents (99.8% pass rate), so rely on behavioural telemetry and in-game consistency instead.

### Cited Findings
- Compulsory comprehension questions: 83.2% passed in Arechar et al., and only those who passed were grouped. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- oTree recommends a single-player lock-in task before arrival-time grouping to reduce dropouts. — [oTree docs](https://otree.readthedocs.io/en/master/_sources/multiplayer/waitpages.rst.txt)
- Standard attention checks are almost fully defeated by an autonomous LLM respondent (99.8% pass rate over 43,000 tests). — [Westwood 2025, via EurekAlert](https://www.eurekalert.org/news-releases/1106172)
- Empirica scopes data to game/player/round/stage and recommends testing UI timing accuracy for timing-dependent procedures. — [Almaatouq et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8516782)
- Velutharambath et al. report that after detecting LLM use, researchers split between excluding the data (56.8%), keeping it flagged (27.3%) and analysing it separately (25%). That shows the lack of standards, which makes pre-registered exclusion rules more important. — [Velutharambath et al. 2026](https://arxiv.org/html/2606.04924)
- Arechar et al. excluded incomplete groups from the main analysis but showed attrition was unrelated to condition, which is the check to report. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)

### Inferences (concrete recommendations)
- **Event-sourced log schema** (append-only, one row per event, never updated in place):
  `event_id (UUIDv7), game_id, round_idx, seat_idx, actor_type {human, ai, system, default}, actor_id (pseudonymous), event_type, payload_json, t_server_ms (monotonic + wall clock UTC), t_client_ms, client_seq, latency_ms, schema_version, build_sha`.
  Event types should include: lobby_join, lobby_timeout, match_formed (requested vs realised condition), round_start, state_snapshot_hash, action_submitted, action_resolved, chat_sent (raw, plus keystroke stats), chat_delivered, tab_hidden/visible, paste_attempt, disconnect, reconnect, seat_takeover, ai_request, ai_response, ai_fallback, game_end, quiz_attempt, survey_item.
  Use a deterministic game engine plus a seeded RNG (`rng_seed` per game) so any game can be replayed from its events. Verify by replaying and comparing `state_snapshot_hash` per round in CI.
- **AI-agent provenance (critical for "AI behaviour patterns").** On every `ai_request`, store provider, exact model snapshot ID (never an alias like "latest"), system prompt hash plus a pointer to the versioned prompt file, persona config, temperature/top_p/max_tokens/seed, tool schema version, the full input context (or its hash with stored payload), raw output, parsed action, parse success, latency, token counts and retry count. Freeze model snapshots for the whole data-collection wave and pre-register them. A forced provider deprecation should start a new, labelled wave, not a silent mid-study swap.
- **Data versioning.** Store raw events immutably (e.g., object storage plus checksums). Derive analysis tables through a versioned pipeline (DVC or git-tagged scripts). Publish a codebook. Tag every game with `study_wave`, `build_sha` and `agent_config_id`.
- **Pre-registration (OSF or AsPredicted).** Register hypotheses, the condition-assignment and fallback rule, the max lobby wait, exclusion rules (failed quiz, AI-suspicion score above threshold, more than X default or fallback rounds, seat takeover, duplicate participant), primary outcomes, and the mixed model.
- **Power for multilevel data.** Units are rounds (20) nested in players nested in games, with repeated games per agent configuration. Use simulation-based power analysis (e.g., R `simr`, or simulating the GLMM directly) from pilot variance components, not closed-form t-test power. The effective N is closer to the number of **humans** (and games) than to the number of rounds. With 20 rounds the gain from more rounds plateaus once within-player correlation is moderate, so budget for more participants rather than longer games.
- **Missing data.** Missing actions are informative (timeouts). Model `timed_out` as an outcome, not a missing value. For surveys, pre-register complete-case analysis plus a sensitivity analysis. Report attrition by condition, as Arechar et al. did.
- **Comprehension quiz before the lobby** with 3 to 5 items on rules, payoff and the identity-disclosure rule, compulsory and with retries capped at 2. Log the number of attempts. Add one in-game consistency check (for example, a round where the dominant action is obvious) instead of classic instructed-response items, which LLMs pass.

### Gaps
- No primary source fetched this session for multilevel power-analysis tools (simr etc.), event-sourcing practice in behavioural experiments, or pre-registration templates for human–AI games. These recommendations are standard practice but uncited here.
- No empirical source found on the reproducibility of LLM-agent behaviour across model snapshots in games.

## 5. Incentives: performance bonuses on Prolific, typical rates, incentive compatibility

### Takeaway
Prolific's floor is £6/$8 per hour, with £9/$12 per hour recommended. Waiting time must be paid, at least £0.10/$0.14 per minute for unmatched waiters. Arechar et al. show that cost-efficient group experiments combine a modest flat fee with a performance-based payout, paid promptly.

### Cited Findings
- Prolific minimum pay is £6/$8 per hour and the recommended rate is £9/$12 per hour. Waiting time counts toward the estimated duration. Unmatched participants get at least £0.10/$0.14 per minute waited. — [Prolific, Oct 2026](https://researcher-help.prolific.com/en/articles/445177-can-i-run-dyadic-studies-on-prolific)
- Arechar et al. used a $1 show-up fee and $0.01 per point (lab $0.02 per point). Online earnings averaged $6.69 (SD $1.03). They recommend a relatively large flat fee for recruitment and prompt payment. — [Arechar et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)

### Inferences
- For a session of about 10 to 15 min (consent, quiz, lobby of at most 2 min, about 6 min of play, survey), pay a base at or above the recommended £9/hr pro rata. Add a performance bonus tied to points, and make it meaningful (for example up to 50 to 100% of the base) so that choices carry real stakes, which is the economics norm of incentive compatibility. State the exact conversion rate in the instructions and test it in the comprehension quiz.
- Pay the bonus on the same points scale regardless of opponent type. Payment should not reveal composition in blind cells until the debrief.
- Bonusing for "detecting AI correctly" adds a second incentive-compatible outcome (identity judgement accuracy), but it can shift attention from the game. Randomise or pre-register it.

### Gaps
- No primary source fetched on Prolific's bonus mechanics (bulk bonus API, fees) or on typical bonus-to-base ratios in 2025–2026 studies. Prolific's service fee on bonuses was not verified.
- No 2023–2026 evidence found on how bonus size affects LLM-outsourcing rates.

## 6. Privacy: chat PII and GDPR when releasing datasets

### Takeaway
Under UK and EU data protection law, pseudonymised data (IDs replaced, but re-identifiable) is still personal data. Only properly anonymised data falls outside it. Free-text chat is the main re-identification risk because people volunteer names, locations, ages and so on. Prolific also forbids collecting PII without approval.

### Cited Findings
- Pseudonymisation removes or masks direct identifiers but leaves data indirectly identifiable, so data protection law still applies. Anonymisation aims at negligible re-identification risk and usually needs further masking. — [UK Data Service](https://ukdataservice.ac.uk/learning-hub/data-producer-support/preparing-data-for-sharing-and-reuse/anonymising-data-and-protecting-participants/coreconcepts/)
- Direct identifiers include names, addresses, email and national IDs. Indirect identifiers such as age, occupation, ethnicity, geography, income and rare traits can identify someone when combined. Risk depends on data size and uniqueness, geographic and temporal detail, linkage with other data, and access conditions. Consent materials should explain sharing, and producers should minimise disclosure risk even when participants consent. — [UK Data Service](https://ukdataservice.ac.uk/learning-hub/data-producer-support/preparing-data-for-sharing-and-reuse/anonymising-data-and-protecting-participants/coreconcepts/)
- Prolific: don't collect PII without prior approval, and use Prolific IDs. — [Prolific](https://researcher-help.prolific.com/en/articles/445177-can-i-run-dyadic-studies-on-prolific)
- Empirica exports omit external identifiers such as Turk IDs by default. — [Almaatouq et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8516782)

### Inferences (concrete recommendations)
- Replace Prolific IDs with a salted hash in all analysis and release files, and keep the key mapping separately with restricted access. Under GDPR the internal dataset is still personal data, which is fine with a lawful basis and a data protection notice.
- **Chat:** tell participants in-game not to share personal information, and run a client-side regex warning for emails, phone numbers and URLs. Before release, run an NER plus regex PII scrub (names, places, emails, numbers, handles). Manually audit a sample, replace hits with typed placeholders (`[NAME]`, `[CITY]`), and log the redaction pipeline version. Coarsen demographics (age bands, region rather than city) and drop exact wall-clock timestamps in favour of game-relative times, since timestamps plus Prolific activity could be linked.
- Get explicit consent for open release of de-identified chat and gameplay. Offer a tiered release: anonymised gameplay plus redacted chat openly, and raw chat under a data-use agreement.
- LLM agents' chat is not personal data, but agent replies can quote human messages, so scrub agent text too.

### Gaps
- No EDPB or ICO 2024–2026 guidance specific to free-text or chat anonymisation was retrieved this session, and nothing on India's DPDP Act 2023 obligations (relevant if the researcher or server is in India).
- No source checked on whether sending participant chat to third-party LLM APIs (OpenAI, Anthropic, etc.) counts as international transfer or processor sharing that must be disclosed in consent. It almost certainly must be disclosed, so name the providers and their data-retention settings in the consent form.
