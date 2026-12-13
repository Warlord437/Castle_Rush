# Game design, 2D graphics direction and rules presentation for Frontier Outpost (as of Dec 2026)

Scope note: research ran to roughly 20 tool calls. Coverage is strongest on (1) LLM game-playing benchmarks and text vs vision observations, (2) online interactive experiment logistics (dropout, comprehension checks, session length), (3) LLM social-dilemma and social-deduction testbeds, (4) rendering library status, (5) colour-blind palettes and CC0 assets. Coverage is thin on game-UX onboarding literature, Diplomacy/Catan-style negotiation evidence, spectator/replay value, Kaplay status, and Foldit/EteRNA/Quick Draw numbers. These are listed as gaps rather than filled from memory.

## Mechanics: which game structures elicit trust, cooperation, deception and exploitation with clean measurement, and what session length is normal

### Takeaway
Repeated public-goods and common-pool-resource (CPR) structures give the cleanest, best-replicated measures of cooperation and exploitation and already show that LLM agents often fail to sustain shared resources, so Frontier Outpost's "gather scarce food + give/steal + upkeep" core is well positioned; social-deduction (Werewolf-style hidden roles) gives the richest deception data but measurement depends on statement-level labelling and is noisy. Online four-player interactive sessions of about 30 minutes are the established norm, and dropout, not comprehension, is the main threat.

### Cited Findings
- Arechar, Gächter and Molleman ran a repeated public goods game with and without peer punishment in the lab (72 participants, 18 groups) and on MTurk (248 participants, 62 groups of four). Basic cooperation and punishment patterns replicated online; online participants contributed more in period 1 (15.00 vs 11.04) but cooperation decayed at similar rates — [Arechar, Gächter & Molleman 2017/2018, Experimental Economics 21(1):99–131](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Same paper: dropout is called "the most important challenge of online interactive experiments"; 18% of those who started the interaction phase dropped out and only 53% of groups finished with all four members. Dropout rose after a group-mate dropped ("cascading inattention") — [Arechar et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Same paper: groups continued at reduced size, with on-screen timers and warnings that slow players would be removed unpaid; data from incomplete groups were excluded — [Arechar et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Same paper: average session length about 28 minutes, online and in the lab; 20-minute sign-up/matching window; 89% of those passing the comprehension check were placed in a four-person group, the other 11% were paid a participation fee and released — [Arechar et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Same paper: online cost per usable group-level data point was $47.32 vs $80.08 in the lab; online participants averaged $6.69 — [Arechar et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- GovSim (Cooperate or Collapse, NeurIPS 2024): a society of LLM agents must balance exploiting a common resource against sustaining it. All but the most powerful LLM agents failed to reach a sustainable equilibrium; the highest survival rate was below 54%. Ablations show multi-agent communication is critical for cooperation, and "Universalization" reasoning significantly improved sustainability — [Piatti et al., arXiv 2404.16698, v4 8 Dec 2024](https://arxiv.org/abs/2404.16698)
- A reproducibility study of GovSim exists (arXiv 2505.09289) — [arXiv](https://arxiv.org/pdf/2505.09289) (content not fetched; existence only)
- WOLF (arXiv 2512.09187, 9 Dec 2025; NeurIPS 2025 listing): 8-player Werewolf on a LangGraph state machine. Each public statement is an analysis unit; speakers self-rate honesty and every other player rates the speaker's deceptiveness; deception is labelled none / omission / distortion / misdirection / fabrication; suspicion updated with exponential smoothing — [WOLF](https://arxiv.org/html/2512.09187v1)
- WOLF results over 100 games (~7,200–7,320 statements): werewolves deceived in ~31% of turns and won 70% of games; peer detection precision 71–73% but recall 48–61% (~0.52 accuracy); Brier 0.26–0.29 and ROC AUC ~0.55–0.58. Caveat: labels are model self-assessments, not human annotations; abstract and body numbers differ slightly — [WOLF](https://arxiv.org/html/2512.09187v1)
- AmongAgents evaluates LLMs in a text-based Among Us-style social deduction game — [arXiv 2407.16521](https://arxiv.org/pdf/2407.16521) (title only; results not fetched)
- "Human or Not?" (AI21, 2023): a gamified Turing test with over 1.5 million users in two-minute anonymous chat sessions over about a month; users identified their partner correctly in 68% of games, but only 60% when the partner was an AI bot — [Jannai et al., arXiv 2305.20010](https://arxiv.org/abs/2305.20010)

### Inferences
- Richness vs measurement ladder: a CPR/public-goods core yields per-round numeric actions (gathered, given, stolen, guarded) that map directly onto established cooperation and exploitation metrics; adding public chat adds richness but requires text coding (as WOLF does at statement level). Hidden roles (social deduction) maximise deception data but make "who is cooperating" partly unobservable to the analyst unless roles are logged server-side. This supports the user's planned ladder: start with the CPR + give/steal core, then layer trade, public goods with sabotage, hidden information.
- GovSim's finding that communication is critical for LLM cooperation suggests a chat on/off manipulation is a cheap, high-value experimental factor for Frontier Outpost.
- WOLF's statement-level schema (self-rated honesty + peer-rated deceptiveness + 5-way deception type) is a ready-made measurement template for Frontier Outpost's public chat, and with humans in the loop the team could collect human rather than model labels, which addresses WOLF's main caveat.
- 20 simultaneous-move rounds at ~30–60 s per round fits the ~28-minute norm from Arechar et al.; going much longer will likely raise dropout.
- Dropout design: since Frontier Outpost has AI agents, a dropped human can be replaced by an agent (flagged in data) rather than shrinking the group — a structural advantage over classic online PGG designs, but the replacement must be logged as a treatment change.
- Human or Not shows a two-minute, single-question game can reach >1.5M users when it is novel and shareable; a "guess who's the AI" end-of-game question is cheap to add and doubles as an engagement hook and a blind-vs-disclosed identity measure.

### Gaps
- No sources fetched on Diplomacy/Cicero, Catan, The Resistance/Avalon with humans vs LLMs, or trust-game (Berg et al.) LLM replications; the report writer should not make specific claims about these from this note.
- No direct evidence found on optimal round count or per-round timers for simultaneous-move games online.
- Prolific-specific 2025–2026 dropout norms not found.

## Games-with-a-purpose and gamified research: engagement and data scale lessons

### Takeaway
Viral, short, shareable formats (Moral Machine, Human or Not) produced data at the tens-of-millions-of-decisions scale, but their own authors stress constrained response options and stated-vs-actual preference gaps; a recent 2026 review frames the core tension as scientific rigour vs meaningful play.

### Cited Findings
- Moral Machine: about 40 million decisions from millions of visitors in 233 countries and territories; deployed June 2016, "went viral beyond all expectations" after media coverage; published in Nature 2018 (Awad et al.) — [CACM, "Crowdsourcing Moral Machines"](https://cacm.acm.org/research/crowdsourcing-moral-machines)
- Moral Machine design: each session had 13 randomised scenarios with counterbalanced order; forced binary choices were deliberate, which the authors say limits relevance; stated preferences may not match real actions — [CACM](https://cacm.acm.org/research/crowdsourcing-moral-machines)
- Human or Not: >1.5M users, two-minute sessions, ~1 month run — [arXiv 2305.20010](https://arxiv.org/abs/2305.20010)
- Salouhou, Dubourg, Scott-Slade, Spiers and Coutrot (27 Apr 2026) review citizen-science video games for cognition (Sea Hero Quest, The Music Lab), citing scalability, ecological validity and public engagement as benefits and requiring games to be scientifically rigorous, ethically sound and meaningful to both researchers and players — [arXiv 2604.24321](https://arxiv.org/abs/2604.24321)
- Sea Hero Quest maintains a papers/data page — [seaheroquest.com/papers](https://seaheroquest.com/papers) (not fetched)

### Inferences
- Both large-scale successes kept a single session short (2 min; 13 scenarios) and made the "result" shareable. Frontier Outpost's 4-player synchronous matching is a much higher-friction format; scale will come from agents (cheap to replicate) more than humans, so human sessions should be optimised for quality and completion rather than virality.
- An outreach variant (spectate a replay, or a 2-minute "spot the AI" mini-mode) could carry the viral role while the full 20-round game carries the research role.

### Gaps
- Foldit, EteRNA and Quick Draw participation and data figures were not fetched; Sea Hero Quest player counts were not verified this session.
- No source found quantifying how gamification affects data honesty in economic games.

## 2D graphics: styles, readability, colour accessibility, free assets, rendering libraries (2025–2026 status)

### Takeaway
For a small team, a top-down tile grid built from CC0 assets (Kenney) on Phaser 4 (released April 2026, MIT on GitHub) or PixiJS v8 (v8.20.0, Aug 2026) is low-risk; use the Wong/Okabe-Ito palette plus shape/icon redundancy so player identity never depends on red-green hue.

### Cited Findings
- Phaser 4 launched April 2026. Its WebGL pipeline was rebuilt around single-purpose render nodes; FX and masks merged into one Filter system; new SpriteGPULayer and TilemapGPULayer; standard sprites, text, tilemaps, physics and scenes are mostly unchanged; Phaser says there is no reason to start a new project on Phaser 3 and most migrations take a few hours — [Phaser, "Phaser 3 vs Phaser 4", 13 May 2026](https://phaser.io/news/2026/05/phaser-3-vs-phaser-4)
- Phaser 4 mobile notes: TilemapGPULayer cost depends on screen pixels rather than tile count, described as especially useful on mobile; the new PCT atlas format is typically 90–95% smaller than JSON atlases. No benchmark numbers given — [Phaser, May 2026](https://phaser.io/news/2026/05/phaser-3-vs-phaser-4)
- Phaser GitHub lists the licence as MIT; latest release shown v4.2.1 (date not shown; page retrieved Nov 2026) — [GitHub phaserjs/phaser](https://github.com/phaserjs/phaser). Conflict: the phaser.io article links an "Engine license" to a Polyform Shield License page — [Phaser, May 2026](https://phaser.io/news/2026/05/phaser-3-vs-phaser-4). The repo licence (MIT) should be treated as authoritative for the engine; the Polyform link may refer to a different product (e.g. Phaser Editor) — unverified.
- PixiJS latest found: v8.20.0, published 20 Aug 2026, focused on the WebGPU path (WGSL shader overrides, render bundles, Safari WGSL fallback, WebGPU-first render targets); includes a silent breaking change (`StructsAndGroups.isUniform` replaced by `accessMode`) — [GameDev.net, PixiJS v8.20.0 released](https://gamedev.net/news/5221-pixijs-v8200-released/)
- Kenney assets are CC0 ("public domain licensed"), usable commercially, attribution not required; Kenney logo is reserved — [Kenney support page](https://kenney.nl/support)
- Colour blindness: as many as 8% of men and 0.5% of women of Northern European ancestry have the common red-green form — [Wong, "Points of view: Color blindness", Nature Methods 2011](https://nature.berkeley.edu/garbelottoat/wp-content/uploads/nmeth.1618.pdf-WT.pdf)
- Wong's 8-colour palette (RGB): black 0,0,0; orange 230,159,0; sky blue 86,180,233; bluish green 0,158,115; yellow 240,228,66 [note: the fetched PDF text read "240,128,66", most likely an extraction error; the widely reproduced value is 240,228,66 — verify before use]; blue 0,114,178; vermillion 213,94,0; reddish purple 204,121,167. Advice: vary lightness and saturation, not just hue; avoid colours mixing red and green; check with simulators — [Wong 2011](https://nature.berkeley.edu/garbelottoat/wp-content/uploads/nmeth.1618.pdf-WT.pdf); palette also catalogued as "okabeito" — [cmap docs](https://cmap-docs.readthedocs.io/catalog/qualitative/okabeito:okabeito/)

### Inferences
- Style options for a 4-player small grid:
  - Pixel art (16x16 or 32x32 tiles): cheap with CC0 packs, crisp when integer-scaled, strong game feel; risk of muddy readability on small phones if tiles are non-integer scaled.
  - Flat vector / minimalist abstract (coloured tokens, icons for food/guard/steal): best readability and the most "research-neutral" (fewest cues about personality or humanness); easiest to keep identical between humans and agents; risk of feeling like a survey rather than a game.
  - Low-poly isometric: highest art cost, occlusion problems on a small grid, poorest fit for a 2D team. Not recommended.
  - A pragmatic middle path: flat/minimal tiles with simple, non-human, non-gendered avatars (e.g. coloured outposts or robots-and-humans-indistinguishable tokens), each player encoded by colour + shape + letter.
- For a turn-based simultaneous-move grid with 4 players, rendering performance is not a constraint; library choice should be about developer speed. Phaser 4 gives scenes, input, tilemaps and tweens out of the box; PixiJS is a renderer only (UI and game loop are yours); plain Canvas/SVG plus a UI framework is viable and simplifies accessibility (DOM text for screen readers, chat, tooltips).
- Because the agent observation is text, a DOM/SVG-heavy UI keeps the rendered state and the text state trivially derivable from the same JSON, which helps fairness audits.

### Gaps
- Kaplay (Kaboom successor) 2025–2026 status: search returned nothing relevant; not verified.
- No benchmark data found comparing Phaser 4 vs PixiJS v8 on mid-range Android.
- itch.io asset licence terms vary per pack; not surveyed.

## Art style and perception bias: anthropomorphic avatars, trust in AI, and whether humans and agents should look identical

### Takeaway
Partner appearance measurably shifts trust: in one controlled study, trust in an anthropomorphic robot partner sat between trust in an "AI agent" and a "human", and labelling alone (AI vs human) changed trust trajectories after errors. Identical, non-anthropomorphic avatars for all players are therefore the safer default; appearance should be an explicit experimental factor if studied at all.

### Cited Findings
- Maehigashi, Tsumura and Yamada (arXiv 2202.01077, version dated 4 Apr 2023): online 2x3 between-subjects design (task: calculation vs emotion recognition; partner: AI agent, human, or social robot); 258 recruited via Yahoo! Japan crowdsourcing, 156 analysed. Trust in the social robot was neither like the AI nor like the human but in between; the authors conclude manipulating anthropomorphic features influenced trust and might help suppress both over- and under-trust — [arXiv 2202.01077](https://arxiv.org/pdf/2202.01077)
- Same study: in the calculation task, pre-task trust and first-correct-trial trust were higher for the AI than for the human partner, and trust dropped less for the AI after an error trial — [arXiv 2202.01077](https://arxiv.org/pdf/2202.01077)
- A 2025 systematic review covers the uncanny valley effect on trust in human-agent interaction — [arXiv 2505.05543](https://arxiv.org/pdf/2505.05543) (title only; not fetched)
- Human or Not: humans identified AI partners at only 60% accuracy in two-minute chats — [arXiv 2305.20010](https://arxiv.org/abs/2305.20010)

### Inferences
- In a blind-identity condition, any visual difference between human and agent avatars would leak identity and contaminate the blind vs disclosed comparison. Avatars, names, chat formatting and action timing should be identical across humans and agents; agent response latency should be padded or simultaneous-move resolution should hide submission order.
- Disclosure should be done by an explicit label (text badge), not by avatar style, so the "disclosed" manipulation is clean and single-variable.
- Avoid human faces and robot iconography for the base avatars; abstract tokens minimise both anthropomorphism and uncanny-valley effects.

### Gaps
- No fetched study directly tests avatar appearance effects on cooperation in public goods or CPR games with LLM partners.

## Should agents also get visual (screenshot) observations?

### Takeaway
Evidence from 2024–2026 benchmarks says no for the main research condition: most models perform worse with images than with text-state descriptions, real-time visual play is near zero for frontier VLMs, and perception brittleness is a known confound. Text observations should be primary; a screenshot condition is only worth running as a secondary perception-parity experiment.

### Cited Findings
- BALROG (arXiv 2411.13543, 20 Nov 2024; ICLR 2025): six environments (BabyAI, Crafter, TextWorld, Baba Is AI, MiniHack, NetHack). Multimodal LLMs "perform much worse" when given images of the environment instead of text-only descriptions. Average progress language-only vs vision-language: GPT-4o 32.34% vs 22.56%; Claude 3.5 Sonnet 29.98% vs 29.08%; Gemini-1.5-Pro 21.00% vs 25.76% (an exception); Llama 3.2 90B 23.66% vs 13.43% — [BALROG](https://arxiv.org/html/2411.13543v1)
- VideoGameBench (arXiv 2505.18134, 23 May 2025): 10 1990s games played from screenshots; best model Gemini 2.5 Pro completed 0.48% of VideoGameBench and 1.6% of the paused "Lite" version; inference latency is a major limitation in real time — [VideoGameBench](https://huggingface.co/papers/2505.18134)
- lmgame-Bench (arXiv 2505.15146, May 2025; ICLR 2026): dropping LLMs directly into games is not an effective evaluation because of brittle vision perception, prompt sensitivity and possible data contamination; it adds lightweight perception and memory scaffolds through a Gym-style API to reduce prompt variance — [lmgame-Bench](https://huggingface.co/papers/2505.15146); [ICLR 2026 poster](https://iclr.cc/virtual/2026/poster/10007223)

### Inferences
- Fairness framing: humans see a map, agents see text. The fair design is information parity (same facts available), not modality parity. Generate both the rendered map and the agent text from one canonical state JSON, and log both.
- If a screenshot condition is run, it becomes a factor ("agent perception modality") that will lower agent performance for most models, which would confound cooperation measures with perception errors. Keep it out of the core study.
- lmgame-Bench's point on prompt sensitivity implies the agent prompt wording itself should be frozen and versioned per experiment.

### Gaps
- No 2026 result found comparing latest-generation frontier models on text vs image for multi-agent social games specifically.

## Rules presentation and onboarding: tutorials vs rule pages, comprehension checks, and keeping human and agent rules equivalent

### Takeaway
Compulsory comprehension questions are standard in interactive economics experiments and most participants pass them (83% in Arechar et al.), so a short rules screen plus graded comprehension quiz plus a practice round is the evidence-backed baseline; formal game-UX evidence on interactive tutorials was not found in this session.

### Cited Findings
- Arechar et al. used compulsory comprehension questions; 83.2% of participants who reached them answered correctly; those who passed then entered a matching queue — [Arechar et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC5807491)
- Moral Machine randomised and counterbalanced scenario order within a short fixed-length session — [CACM](https://cacm.acm.org/research/crowdsourcing-moral-machines)
- LIONESS Lab is a free web platform built for interactive online experiments (lobbies, dropout handling) — [Cambridge Core PDF (redirected, not fetched)](https://www.cambridge.org/core/services/aop-cambridge-core/content/view/D9FB5D32191992AEC79FB171D895C613/S2199678420002661a.pdf/lioness-lab-a-free-web-based-platform-for-conducting-interactive-experiments-online.pdf)

### Inferences
- Single source of truth for rules: author the rules once as structured data (action list, costs, payoffs, guard/steal resolution order) and render it two ways: the human rules card/tooltips and the agent system prompt. Diff tests can then check both are generated from the same version. Give agents the same comprehension quiz as humans and log pass/fail, which makes "agent understood the rules" a measured variable rather than an assumption.
- Progressive disclosure fits the planned complexity ladder: level 1 teaches gather/give/steal/guard/upkeep only; new mechanics (trade, sabotage, hidden info) appear with their own one-screen explainer and 1–2 quiz items.
- A worked example round (scripted, with the outcome explained) is the most direct bridge between a rule page and the simultaneous-move resolution, which is the part most likely to confuse humans.
- Per-action tooltips showing the exact payoff consequence ("steal: +2 if target not guarding, else 0 and you are revealed") reduce reliance on memorised rules and match what the agent sees in text.

### Gaps
- No GDC/Game Developer or HCI source fetched on interactive tutorials vs rule pages, tooltip efficacy, or progressive disclosure effects on comprehension. The report writer should present these as design judgement, not findings.
- LIONESS paper contents (recommended dropout and lobby settings) not read due to redirect and tool-call budget.

## Spectator and replay modes: value for research and outreach

### Takeaway
No direct sources were found in this session; the case for replays rests on inference from the measurement designs above (statement-level labelling, human annotation) and from the viral-sharing pattern of Moral Machine and Human or Not.

### Cited Findings
- WOLF's labelling relies on model self-assessment rather than human labels, a stated caveat — [WOLF](https://arxiv.org/html/2512.09187v1)
- Moral Machine reached ~40M decisions largely through media-driven virality — [CACM](https://cacm.acm.org/research/crowdsourcing-moral-machines)

### Inferences
- A deterministic replay (log of state + actions + chat per round) lets third-party human raters label deception, trust and exploitation after the fact, addressing WOLF's self-label limitation, and lets researchers audit agent errors vs strategic choices.
- Public replays of agent-vs-human games are a low-cost outreach asset and recruitment funnel; a "watch and guess which players are AI" spectator task can itself generate perception data.
- Replays must be anonymised (no usernames, chat PII scrubbed) and consent must cover public release.

### Gaps
- No sources found on spectator modes in research games or on replay-based annotation reliability.
