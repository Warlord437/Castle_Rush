I audited the proposal three ways: recomputed every number, checked the rules and map for internal consistency, and verified the load-bearing external facts and citations against live sources. Verdict: **approve the phased plan — agent-only first is correct — but fix the items below before anything goes on OSF.** One of them changes what the $3k confirmatory study can actually claim.

## 1. External facts: verified, with two corrections

| Claim | Status |
|---|---|
| Haiku 5.5 at $0.10/$0.50 per M | ✅ Confirmed, **but only for prompts ≤100K tokens**; >100K prompts cost $0.50/$2.50 [[2]]. Your 650-token prompts are safe; keep it that way in Kingdom. Caching saves up to 90%, batch 50% [[2]]. |
| GPT-6 Astra at $10/$50 | ✅ Confirmed [[14]]. Note **GPT-6.2 Astra now exists at $8/$40** [[12]] — pin deliberately and say why; background-mode requests run 30% below standard [[11]]. |
| Fly.io Free plan, Nov 23, $5/mo | ✅ Confirmed: $5 usage/month, up to 3 Machines, card required, personal orgs [[20]][[26]]. |
| Prolific 33.3% academic fee | ✅ Confirmed; requires institutional email **and** selecting Academia/Non-profit; company rate is 42.8% [[30]][[34]]. |
| Masumori framing effect 83%→17% | ✅ GPT-4o, 83.3%→16.7%, arXiv 2508.12920 [[69]]. |
| CoopEval, contracts | ✅ ICML 2026, Tewolde et al.; contracting and mediation most effective [[41]]. |
| Anwar & Georgalos 49%→84% | ✅ Attribution correct: n=234, lab, indefinitely repeated **dyadic** PD, pinned GPT-5.2 snapshot, all conditions **labelled** [[51]]. |

## 2. Literature framing: one real problem

Your narrative — "older studies found a penalty; 2026 studies with chat found none" — is too tidy, and a reviewer will break it:

- **Mutzner, Yasseri & Rauhut 2026** is an online 4-player PGG with **3 humans + 1 bot, framed human or AI** (N=236) — and found **no label penalty without chat** [[57]]. So chat is not the only thing erasing the penalty; game structure matters. This is also your closest prior design and belongs in the case-studies table, not just the sources list. Your differentiators against it: LLM seats vs scripted bot, theft vs contributions, blind vs labelled, full composition grid.
- **Godazgar, Mutzner & Yasseri (Nov 25, 2026)**, "The cost of being seen as AI in group bargaining" (N=2,234, listed on the same page): AI-labelled players earned **~18% less per round** [[57]]. A 2026 penalty result, two weeks old. The field doesn't just "disagree across years" — it disagrees *right now*, which strengthens your motivation if you cite it.
- Also add **Jiang et al. 2025** (hybrid mini-societies, LLM bots, disclosure, N=975) to the sweep.

The combination claim survives: nobody has **blind** composition-varied commons with deterministic theft and LLM seats. Sharpen the pitch to that.

## 3. Internal audit: what checks out

Token math (58.4k/match, $0.0084 Haiku / $0.84 Astra), $6.00/person, pilot ≈$371, 14–22M tokens for an Astra human arm, 6.3/7.6-minute matches, earliest coronation round 19 — all recompute correctly. **The Kingdom map is exactly C4-symmetric** (I checked all 81 cells under 90° rotation; quadrant multisets identical). Good.

## 4. Must-fix before pre-registration

**F1 — The budgeted confirmatory wave cannot answer your headline contrast.** The exec summary promises Human→AI vs Human→Human. But wave 1 seats only 0 and 1 human (plus a "small 2-human pilot"), so H→H pairs barely exist. The $3k buys the **disclosure contrast** (blind vs labelled H→A, and A→H vs A→A), not the machine-penalty contrast. Decide now: either (a) reframe the primary pre-registered contrast as disclosure — which is also your most novel cell, since Anwar and Mutzner both ran *labelled* designs — and move H→H to wave 1b; or (b) put ~200 of the 400 people into scheduled 2H+2AI tables (same participant cost, ~100 matches, but dropout and realised-condition drift). I recommend (a).

**F2 — Detection has a base-rate problem.** With ~80% of blind games being 1H+3AI, "always guess AI" scores ~90% raw accuracy. Score **d′/AUC, not accuracy**; pre-register the base rate; mirror the 20%-multi-human quota in the labelled arm (otherwise disclosure is confounded with composition); randomise session slots across the day (otherwise composition is confounded with time).

**F3 — Power, concretely.** For a person-level steal-rate outcome, two arms, α=.05, 80%: at 200/arm the minimum detectable difference is **4.2 / 5.6 / 8.4 pp** for between-person SD 0.15 / 0.20 / 0.30; at 100/arm it's ~8 pp at SD 0.20. Karpus-sized effects are trivially detectable; Anwar's ~8 pp gap is borderline. The pilot's job is to estimate that SD — and to check for **floor effects**: Anwar's AI rarely defected first and humans cooperated unconditionally against it [[51]]; if your pinned Haiku prompt is similarly saintly, chat may push stealing to ~0 and a "well-powered null" becomes variance-starved. Pre-register a smallest effect of interest.

**F4 — Budget lines.** $2,510 implies **418 people, not 400** — state the replacement assumption (~4.5%) or correct to $2,400. And the "10M credits" table assumes fungible raw tokens; real API credits are dollar-denominated:

| If "10M" means… | v0 | low-reasoning | long history |
|---|---|---|---|
| raw tokens | ~170 matches | ~110 | ~40 |
| $100 of credit (10M × $10/M input) | **~119** | **~42** | ~38 |

The right-hand interpretation likely binds. Also, your risk table's mitigation "hundreds of runs per cell" is only feasible on Haiku, never on Astra at 50–80/cell.

**F5 — Rules bugs.** (i) The troubles deck has **8 personal cards** but blocks of 4 matches give each seat only 4 cards — "every personal card once per block" needs blocks of 8, or a 4-card personal deck drawn every match. (ii) The oath-break Prestige penalty is "being tested" but **appears nowhere in the rules or the Winning table** — the re-test isn't testing the fix until you write a number (e.g., −1/oath). (iii) Coordinates: the signals section says **A–J / 1–10**, the board is **A–I / 1–9**. (iv) Per-tile production rates are missing — the simulator needs them.

**F6 — Ops numbers.** Full-context logs are ~340 KB/match → **~3.5 GB per 10k matches**, not 0.25 GB (still inside R2's free 10 GB). "~25 records/match" contradicts your own schema: seat-round + AI-call + resolve lines give **≥181**. And the real concurrency limit is **provider RPM, not the Fly box**: 100 live matches ≈ 1,100 RPM; at a Tier-1 50 RPM key, 10k headless matches take ~267 hours. Request a tier increase now, and run headless matches through the **Batch API (−50% [[2]]**; ~$42/10k matches) or OpenAI background mode (−30% [[11]]) — the four seats of a round are independent, so they batch cleanly.

**F7 — One exclusion rule is outcome-dependent.** "Exclude match if an AI seat falls back >2/20 rounds" deletes paid human data for a provider-side failure. Keep the match, flag the seat-rounds, run it as a sensitivity analysis, report attrition by arm, pay in full.

**F8 — The exploitation denominator is endogenous.** "Opportunities" depend on others' positions, which are themselves outcomes of prior behaviour. Pre-register the exposure offset and keep the SRM actor/partner/relationship decomposition you already planned.

## 5. This week, dated

| Date | Action | Decision point |
|---|---|---|
| **Dec 8–9** | Verify credits: Anthropic **console** billing ≠ claude.ai subscription; OpenAI **platform** billing ≠ ChatGPT workspace credits. Make one $0.01 test call per key with the pinned snapshot and watch which balance moves. | If Astra credits are workspace credits → drop the Astra arm, Haiku-only league. If dollars → use the ~119/42 column. |
| **Dec 9–11** | Fix the two live bugs (full-deadline rounds; timeout + logged fallback). Request Anthropic RPM tier increase. | — |
| **Dec 11** | Send the partner package (2-page brief + proposal) to your co-author's institution and 2–3 US labs — the same iSchool labs you're applying to. Ask explicitly: IRB sponsorship, institutional Prolific email, $5k. | — |
| **Dec 12–14** | Freeze rules v1 + prompt v1 (hashed). Run 500 Haiku matches, 2 agent-side label arms × 250, via Batch API (~$2–6). Replay CI green. | First result, no humans, no IRB. |
| **Dec 15** | OSF pre-registration (agent-only) + preprint draft. | A citable DOI lands before most PhD deadlines — and the per-call token/latency logs are exactly the "compute" dataset your research statement promises. |
| **Dec 18–22** | Kingdom re-test with F5 fixes. | Gates: no strategy >40%, round-8 leader <55%, coronation live in 15–35%. |
| **Jan 15** | Partner gate. | Lab + IRB path committed → ethics app by Jan 22, pilot ~Feb. Otherwise: agent-only registered report, zero human spend. |

Bottom line: the engineering and budget discipline are genuinely strong — the map, the token math, and the hosting choice all survive scrutiny. The two things that would hurt you in review are scientific, not technical: a confirmatory wave that doesn't test the headline claim (F1), and a literature framing that a two-week-old paper contradicts (§2). Both are fixable this week, for $0.