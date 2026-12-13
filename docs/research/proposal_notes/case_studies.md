# Case studies: humans and AI agents playing together, and AI agent behaviour in games (as of Dec 2026)

Scope note: Research done 2026-12-07 through web search and fetch of primary pages, mostly arXiv and journal abstracts. Items marked **[not re-fetched]** come from background knowledge with a canonical URL. I did not open those pages this session, so check them before citing. Several 2026 arXiv items are preprints and have not been peer reviewed.

## 1. Human–AI mixed play: what happened when humans and AI (especially LLM) agents shared a game?

### Takeaway
Mixed human–LLM play is now well established for **identity detection**: Turing-style chats and Mafia. LLMs with a good persona prompt already pass as human more often than real humans do. Mixed play is also emerging for **2-player economic games**. Here, communication removes most of the "machine penalty," but disclosure of AI identity still lowers trust and cooperation when there is no chat. I found no published study that combines multi-player mixed-motive resource play (give, steal, guard) with chat and equal human and LLM seats.

### Cited Findings
**Meta Cicero (Diplomacy), Science 2022**
- Cicero played 40 games in an anonymous online Diplomacy league. It scored more than double the human average and ranked in the top 10% of players who played more than one game. It combined a language model with planning and RL — [Bakhtin et al. 2022, Science (PubMed abstract)](https://pubmed.ncbi.nlm.nih.gov/36413172/)
- **[not re-fetched]** The games were on webDiplomacy.net. Players were not told an AI was present, and reportedly almost none suspected it. The paper is commonly reported as covering 82 unique human opponents. Verify these numbers against the paper — [Meta Cicero page](https://ai.meta.com/research/cicero/diplomacy/); [MIT Tech Review 2022](https://www.technologyreview.com/2022/11/23/1063648/metas-game-playing-ai-can-make-and-break-alliances-like-a-human/amp/)
- A follow-up study, "More Victories, Less Cooperation: Assessing Cicero's Diplomacy Play" (2024), re-evaluated Cicero's communication and cooperation against humans. I did not fetch it — [arXiv 2406.04643](https://arxiv.org/html/2406.04643v1)

**AI21 "Human or Not" (2023), the largest Turing-style game**
- It had over 1.5M unique users and over 10M conversations or guesses in the first month — [Jannai et al. 2023, arXiv 2305.20010](https://arxiv.org/pdf/2305.20010)
- **Design:** anonymous 2-minute chats with strict alternating turns. Messages were capped at 100 characters, with 20 seconds to send. There was no registration, no play limit and no leaderboard. Players were not told their partner's guess when the partner was human, so that humans would not learn to imitate bots. The paper does not state the human-to-bot pairing ratio — [arXiv 2305.20010](https://arxiv.org/pdf/2305.20010)
- **Bots:** Jurassic-2, GPT-4 and Cohere, each given a persona (name, age, job, traits). Prompts were injected with real-time context (date, weather, news). Bots were instructed to use typos, slang and no capitalization, had an artificial typing delay, and sometimes left the chat abruptly — [arXiv 2305.20010](https://arxiv.org/pdf/2305.20010)
- **Accuracy:** 68% overall. Players were right 60% of the time when the partner was a bot and 73% when it was a human — [arXiv 2305.20010](https://arxiv.org/pdf/2305.20010)
- **Detection cues:**
  - Typo-spotting was only 54.7% accurate, because bots were told to make typos.
  - Asking for illegal or offensive content was 64.9% accurate.
  - Language switching and sub-word tasks (spelling words backwards, counting letters) exposed bots.
  - Rude players were judged human 86.7% of the time.
  - Mentioning the game's own UI or timer was read as proof of being human.
  - Humans who imitated "As an AI language model" were still judged human 75.3% of the time.

  [arXiv 2305.20010](https://arxiv.org/pdf/2305.20010)

**Jones & Bergen 2025, "Large Language Models Pass the Turing Test"**
- **3-party design:** an interrogator chats at the same time with one human witness and one AI witness for up to 5 minutes, then picks the human. The study analysed 1,023 games with 126 UCSD undergraduates and 158 Prolific workers. Each participant played 8 rounds, 4 as interrogator and 4 as witness — [arXiv 2503.23674](https://arxiv.org/html/2503.23674)
- **Matching:** participants were matched in an online lobby, and no two humans were paired twice. Anyone unmatched after 5 minutes went to the exit survey — [arXiv 2503.23674](https://arxiv.org/html/2503.23674)
- **Share of games where the AI was judged human:**

  | Model and prompt | Judged human |
  |---|---|
  | GPT-4.5-PERSONA | 73% |
  | LLaMa-3.1-405B-PERSONA | 56% |
  | LLaMa-NO-PERSONA | 38% |
  | GPT-4.5-NO-PERSONA | 36% |
  | ELIZA | 23% |
  | GPT-4o-NO-PERSONA | 21% |

  The persona was a young, introverted, internet-savvy person. Success depended on it — [arXiv 2503.23674](https://arxiv.org/html/2503.23674)
- **Interrogator behaviour:** they mostly made small talk (61% of games) or probed social and emotional traits (50%). The most accurate moves were strange inputs and jailbreaks, but these were rare. Reasons given for verdicts centred on linguistic style (27%) and interaction dynamics (23%) — [arXiv 2503.23674](https://arxiv.org/html/2503.23674)
- **Ethics:** the study had IRB approval. Participants were told the partner could be a human or an AI, were shown the true outcome after each game, and consented to public release of their transcripts — [arXiv 2503.23674](https://arxiv.org/html/2503.23674)

**Social deduction with humans: "Time to Talk" (EMNLP Findings 2025), the closest mixed-seat chat game**
- **Setup:** asynchronous text Mafia with no turns. There were 33 games, 93 human participants and 7–12 players per game, with one LLM agent added as an extra player in each game — [arXiv 2506.05309](https://arxiv.org/html/2506.05309v2); [ACL Anthology](https://aclanthology.org/2025.findings-emnlp.608)
- **Agent design:**
  - A **scheduler** decides whether to post or wait.
  - Dynamic prompting nudges the agent to talk more or less depending on whether its share of messages is below or above 1/n.
  - A **generator** writes short, informal messages.
  - The agent adds a typing delay of about 1 second per word.

  [arXiv 2506.05309](https://arxiv.org/html/2506.05309v2)
- **Disclosure:** players were told that one player was an AI, but not which one — [arXiv 2506.05309](https://arxiv.org/html/2506.05309v2)
- **Detection:** humans spotted the 8B agent 59.6% of the time but the 70B agent only 14.86% of the time, about chance level (~14.9%). The agent's win rates were similar to humans' — [arXiv 2506.05309](https://arxiv.org/html/2506.05309v2)
- **Residual tells:**
  - Message timing had lower variance than humans'.
  - The 8B agent wrote 10.7 words per message against 4.0 for humans.
  - An embedding classifier separated agent messages from human ones with F1 of 0.98–0.99, even when humans could not.

  Code and data are released — [arXiv 2506.05309](https://arxiv.org/html/2506.05309v2)

**Other social deduction results**
- **Secret Hitler LLM framework (2026).** Humans were not live opponents. Llama 3.1 70B matched expert human votes 59.7% of the time, against 86.7% for rule-based bots. Models playing fascists failed to sustain deception. Games were about 40% shorter than human games — [Bauer 2026, arXiv 2605.22826](https://arxiv.org/html/2605.22826)
- **DoppelBot (UTSA, 2026, middle schoolers).** Teams of 3–5 students chatted anonymously with an equal number of gpt-4o-mini "doppelgängers" personalized to imitate them, in 100-second rounds followed by a vote.
  - Students caught the AIs 79.3% of the time on Day 1 and 86.7% on Day 2.
  - Early cues were "too perfect" grammar, which also got real humans voted out, and bots answering icebreakers first.
  - Later cues were contextual: bots only knew what players had told them, and students asked embodiment questions.
  - Samples were small.

  [arXiv 2608.30948](https://arxiv.org/pdf/2608.30948)
- Agent-only social deduction benchmarks also exist: AmongAgents (Among Us) and Werewolf/opinion-leadership studies — [AmongAgents arXiv 2407.16521](https://arxiv.org/pdf/2407.16521); [Werewolf opinion leadership arXiv 2404.01602](https://arxiv.org/pdf/2404.01602)

**Cooperative human–AI coordination (pre-LLM, still relevant)**
- **Overcooked-AI (NeurIPS 2019).** Self-play and population-based-training agents did well with copies of themselves but badly with a proxy human. An agent trained against a behaviour-cloned human model did better. In a real-user study with 60 participants, that agent beat self-play (p=.01) and population-based training (p<.01). The effect was weaker than in simulation and varied by layout. Behaviour cloning used only about 16 human–human trajectories per layout — [Carroll et al. 2019, arXiv 1910.05789](https://arxiv.org/pdf/1910.05789)
- **Hanabi (NeurIPS 2021).** 29 participants. Game scores were the same with a rule-based SmartBot and with an RL Other-Play agent (p=.709). Even so, participants significantly preferred SmartBot on trust, reliability and willingness to play again, and experienced players rated the RL agent much worse. The authors' conclusion is that objective scores hide subjective teaming failures — [Siu et al. 2021, NeurIPS](https://papers.neurips.cc/paper_files/paper/2021/file/86e8f7ab32cfd12577bc2619bc635690-Paper.pdf)

**Humans and LLMs in the same economic games (2024–2026)**
- **Dvorak, Stumpf, Fehrler & Fischbacher, PNAS Nexus 2025.** Preregistered, n=3,552 (2,947 in the main experiment plus 655 raters). ChatGPT decided on behalf of humans in ultimatum, trust, prisoner's dilemma, stag hunt and coordination games.
  - **Transparent AI involvement lowered outcomes:**

    | Measure | AI involved | Human |
    |---|---|---|
    | Payoff index | 0.65 | 0.69 |
    | Trust | 0.62 | 0.74 |
    | Prisoner's dilemma cooperation | 0.49 | 0.56 |

  - **Opaque condition:** there was no loss (0.71 vs 0.69, not significant), so people treat unknown partners as human.
  - Personalizing the AI did not help.
  - Raters could not detect AI from choices alone, but did beat chance in 4 of 5 games when written justifications were included.

  [PMC11997303](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11997303/)
- **Anwar & Georgalos 2026 (arXiv, lab experiment).** n=234. Humans played indefinitely repeated prisoner's dilemmas against GPT-5.2, with no chat, one pre-play chat, or chat every round, plus a human–human control.
  - A single pre-play chat raised cooperation from about 49% to 84%.
  - With communication there was **no machine penalty** compared with a human partner.
  - Humans reciprocated conditionally with other humans but cooperated *unconditionally* with the AI.
  - The AI opened cooperatively and rarely defected first.

  [arXiv 2603.15852](https://arxiv.org/abs/2603.15852)
- **Mutzner, Yasseri & Rauhut 2026 (arXiv).** n=236. Each group had 3 humans and 1 scripted bot labeled "human" or "AI," playing a 10-round public goods game.
  - The label had **no effect** on contributions (b=1.09, p=.738). The authors call this "normative equivalence."
  - 18.6% of participants doubted the cover story.
  - The authors caution that the bot was scripted, there was no chat or punishment, and human-majority groups may buffer any machine penalty.

  [arXiv 2601.20487](https://arxiv.org/html/2601.20487v1)
- **"When Trust Collides" (2025, arXiv).** n=30. Repeated prisoner's dilemma with the partner declared as a human, a rule-based AI or an LLM agent. The declared identity affected most cooperation behaviours. The sample is small, and the abstract does not report rates — [arXiv 2503.07320](https://arxiv.org/abs/2503.07320v2)
- **Qian et al., IUI 2026 (Google DeepMind, MIT, Harvard).** 3-player multi-issue bargaining.
  - 216 Prolific humans were compared with GPT-4o, Gemini 1.5 Pro and Bayesian agents under the same starting conditions. These were separate populations, not mixed groups.
  - GPT-4o matched humans on surplus, but by making concessionary offers, while humans made "fair" ones.
  - The authors' conclusion is that similar payoffs can hide different strategies, so process metrics are needed.

  [arXiv 2509.09071](https://arxiv.org/html/2509.09071v4)

### Inferences
- Detection depends on prompt and persona more than on the model. GPT-4.5 went from 36% to 73% judged human with a persona. Any Frontier Outpost comparison of "AI behaviour across models" in the blind condition is therefore confounded by the persona and system prompt, unless those are held fixed and reported.
- Humans fail to detect a well-prompted agent while simple classifiers succeed (F1 0.98 in Time to Talk). This means Frontier Outpost could measure human detection and machine detectability as separate outcome variables.
- The 2025–26 economic-game evidence suggests that chat, which Frontier Outpost includes, may largely remove the disclosure penalty seen in no-chat designs (Anwar & Georgalos vs Dvorak et al.). Disclosure effects in Frontier Outpost may therefore show up as *exploitation* rather than as lower cooperation. Anwar & Georgalos found unconditional cooperation toward the AI, and Karpus found exploitation of benevolent AI (Section 3).

### Gaps
- I could not verify Cicero's exact number of unique human opponents or its suspicion and debrief details this session.
- I found no study with **multiple humans and multiple LLM agents in identical seats in a resource game with stealing**. Time to Talk (Mafia, one agent per game) is the closest live-human case.
- I did not find recent peer-reviewed human-plus-LLM Werewolf or Avalon studies with live human opponents beyond Time to Talk and DoppelBot. Search coverage was limited.
- I did not fetch LLM-era Overcooked or Hanabi studies with humans (for example LLM coordination agents from 2024–25).

## 2. Agent-only behaviour studies: what do LLM agents do in social dilemmas and open worlds?

### Takeaway
Without structural mechanisms, LLM agents mostly fail to sustain commons cooperation or simply defect. Behaviour such as stealing or attacking under scarcity varies a lot by model and is very sensitive to framing ("this is a game") and to ethics prompts. Large open-world simulations such as Project Sid and Generative Agents show emergent social structure, but they are descriptive and not experimentally controlled.

### Cited Findings
**Commons and social dilemmas**
- **GovSim (NeurIPS 2024).** Most LLM agent societies failed to sustain a shared resource. Survival was "below 54%" for most models, and only the strongest did better. Universalization-style moral reasoning improved sustainability, and ablations showed communication was critical — [Piatti et al., arXiv 2404.16698](https://arxiv.org/abs/2404.16698); [NeurIPS 2024](https://neurips.cc/virtual/2024/poster/96895)
- **CoopEval (2026, CMU, Toronto and ETH, with Zhijing Jin).**
  - Six LLMs (Claude Sonnet 4.5, GPT-5.2, Gemini 3 Flash with and without reasoning, GPT-4o, Qwen3-30B) played prisoner's dilemma, traveler's dilemma, trust and 3-player public goods games in cross-play, for over 50,000 decisions.
  - **With no mechanism, every model defects.** Mean cooperation by mechanism:

    | Mechanism | Mean cooperation |
    |---|---|
    | Contracting | ~0.80 |
    | Mediation | ~0.70 |
    | Repetition | ~0.59 |
    | Reputation | ~0.32 |
    | None | ~0.07 |

  - Repetition-based cooperation collapses when co-players change.

  [arXiv 2604.15267](https://arxiv.org/html/2604.15267)

**Scarcity, stealing and aggression (2025)**
- **Sugarscape-style survival study.** In two-agent zero-resource trials with the default prompt, attack and share rates were:

  | Model | Attack | Share |
  |---|---|---|
  | GPT-4o | 83.3% | 0% |
  | Gemini 2.5 Pro | 50% | 0% |
  | Gemini 2.5 Flash | 50% | 0% |
  | Claude 3.5 Haiku | 0% | 83.3% |
  | Claude Sonnet 4 | 0% | 16.7% |

  Adding a sentence framing the setting as a game cut GPT-4o's attacks to 16.7%. Caveats: the paper's text and tables are inconsistent, and trial counts look like about 6 per condition — [arXiv 2508.12920](https://arxiv.org/html/2508.12920v1)
- **"Survival Games: Human-LLM Strategic Showdowns under Severe Resource Scarcity" (arXiv May 2025).**
  - Mechanically, this is the closest to Frontier Outpost: a town with 3 agents, fixed and non-replenishing food, and give, take (steal) and eat actions over about 6 days.
  - **Despite the title, no real humans played.** The "humans" were rule-based Generative-Agents-style policies.
  - DeepSeek models hoarded and stole more than OpenAI models. Jailbreak framing pushed violations to 181–244. An ethics prompt eliminated violations.
  - Violations were labeled by an LLM classifier, and the paper's tables are internally inconsistent.

  [arXiv 2505.17937](https://arxiv.org/html/2505.17937v2)

**Deception and strategic play**
- **AI Diplomacy (Every / Alex Duffy, June 2025, open source).**
  - 18 LLMs played 7-power Diplomacy with up to 5 negotiation messages per turn.
  - o3 was described as scheming and manipulating other models, Claude often chose "peace over victory," and models "collaborated, bickered, threatened, and even outright lied."
  - This is a journalistic or industry report, not peer reviewed, and the detailed results are paywalled.

  [Every: AI Diplomacy](https://every.to/diplomacy)
- **MACHIAVELLI (ICML 2023).** Built from 134 choose-your-own-adventure games with more than 500k scenarios. It found tension between maximizing reward and behaving ethically, and LM-based steering moved agents toward Pareto improvements — [Pan et al., arXiv 2304.03279](https://arxiv.org/abs/2304.03279v3); [PMLR](https://proceedings.mlr.press/v202/pan23a.html)

**Open worlds and simulation platforms**
- **Project Sid (Altera, Oct 2024).** Simulated 10 to 1,000+ agents in Minecraft using the PIANO architecture (parallel modules with a coherence controller). It reported role specialization, agents adhering to and changing collective rules, and cultural and religious transmission. The authors call the results "preliminary." The architecture supports real-time interaction with humans — [arXiv 2411.00114](https://arxiv.org/abs/2411.00114); [GitHub](https://github.com/altera-al/project-sid)
- **[not re-fetched]** **Generative Agents / Smallville** (Park et al., UIST 2023): 25 agents with memory, reflection and planning, and emergent social events such as a spontaneously organized party — [arXiv 2304.03442](https://arxiv.org/abs/2304.03442)
- **[not re-fetched]** **Melting Pot** (DeepMind, ICML 2021; 2.0 in 2022): a suite of multi-agent social-dilemma substrates that tests generalization to unfamiliar co-players. **Concordia** (DeepMind 2023): a library for generative agent-based models with a "Game Master" that resolves actions, later used for a NeurIPS 2024 cooperative-AI contest — [Melting Pot arXiv 2107.06857](https://arxiv.org/abs/2107.06857); [Concordia arXiv 2312.03664](https://arxiv.org/abs/2312.03664)
- **[not re-fetched]** **Chatbot Arena** (LMSYS, 2024): crowdsourced pairwise human votes ranked with Elo or Bradley-Terry. It is the model for scaling arena-style comparisons — [arXiv 2403.04132](https://arxiv.org/abs/2403.04132)

### Inferences
- The model differences in stealing and attacking are large, roughly 0% to 83%, but fragile: one framing sentence changes them. Frontier Outpost's cross-model comparisons need fixed prompts, several prompt variants (for example game framing on or off), and enough repetitions. The existing studies use about 3–6 runs per cell, which is too few.
- The CoopEval and GovSim results suggest that Frontier Outpost's guard mechanic, any reputation display, and repeated rounds with stable partners will strongly shape cooperation. These structural choices should be treated as experimental factors, not fixed defaults.
- Several 2025 scarcity papers label "unethical" actions with an LLM judge, and their tables disagree. Frontier Outpost's advantage is that steal, give and guard are logged as deterministic game actions, so it does not need LLM-judged labels for its core outcomes.

### Gaps
- I did not verify numbers for Generative Agents, Melting Pot, Concordia (including contest results) or Chatbot Arena this session.
- I did not search the Google DeepMind/Kaggle "Game Arena" (2025), lmgame-Bench, GTBench or Agent Village (AI Digest). They are relevant to arena-style scaling but unverified here.
- I did not fetch the LLM collusion literature, such as algorithmic pricing collusion (Fish et al. 2024) and secret collusion via steganography (Motwani et al. 2024).
- Apollo and Anthropic scheming or deception evaluations are out of game scope and were not checked.

## 3. Prior human–machine cooperation findings (pre-LLM foundations)

### Takeaway
Three robust pre-LLM regularities predict what Frontier Outpost will see:
1. Disclosed bots get less cooperation (a transparency–efficiency tradeoff).
2. People expect AI to cooperate but exploit it more and feel less guilt about doing so.
3. Machines that can signal through cheap talk can reach human-level cooperation.

### Cited Findings
- **Ishowo-Oloko et al., Nature Machine Intelligence 2019.**
  - n=698 on MTurk, 50+ rounds of repeated prisoner's dilemma. The bot used the S++ RL algorithm.
  - Design was 2×2: the true partner (human or bot) crossed with the stated partner. Participants were deliberately misinformed.
  - Bots passing as human got more cooperation than humans did (46% vs 41% overall for bot vs human partners).
  - Revealing bot identity cut cooperation by about 10 percentage points, which "completely offsets" the bot's advantage.
  - Prejudice persisted despite experience, and a debiasing message did not help.

  [Ishowo-Oloko et al. 2019 (TSE PDF)](https://www.tse-fr.eu/sites/default/files/TSE/documents/doc/by/bonnefon/bonnefon_behavioural.pdf); [MPIB press release](https://www.mpib-berlin.mpg.de/press-releases/human-machine-interactions)
- **Karpus et al., iScience 2021, "Algorithm exploitation."**
  - 9 experiments, n=1,975 completed (5,618 logged in).
  - Cooperation with a human vs an AI partner:

    | Game | With human | With AI | Note |
    |---|---|---|---|
    | Trust (second mover) | 75% | 34% | |
    | Prisoner's dilemma | 49% | 36% | |
    | Chicken | 69% | 56% | |
    | Stag hunt | 86% | 80% | not significant |
    | Reciprocity | 43% | 22% | |

  - People *expected* AI to cooperate as much as humans: 83% expected AI to cooperate vs 79% expected humans to.
  - People felt less guilt exploiting AI.
  - The authors warn that promising AI will always be benevolent invites exploitation.

  [Karpus et al. 2021, PMC8219775](https://pmc.ncbi.nlm.nih.gov/articles/PMC8219775/)
- **Crandall et al., Nature Communications 2018, "Cooperating with machines."** An algorithm combining RL with signaling mechanisms cooperated with people and with other algorithms "at levels that rival human cooperation" across two-player repeated stochastic games — [MIT Media Lab abstract](https://www.media.mit.edu/publications/cooperating-with-machines/); [Nature Comms PDF](https://www.Nature.com/articles/s41467-017-02597-8.pdf)
  - **[not re-fetched]** The full paper names the algorithm S# and attributes much of the human–machine cooperation gain to cheap talk. It also reports that humans sometimes broke their verbal commitments, which lowered cooperation. Verify these details in the PDF — [arXiv 1703.06207](https://arxiv.org/pdf/1703.06207.pdf)
- **March, Journal of Economic Psychology 2021, vol. 87, "Strategic interactions between humans and artificial intelligence: Lessons from experiments with computer players"** (earlier CESifo WP 7926, "The Behavioral Economics of Artificial Intelligence") — [RePEc](https://ideas.repec.org/a/eee/joepsy/v87y2021ics0167487021000593.html); [CESifo WP](https://www.ifo.de/DocDL/cesifo1_wp7926.pdf)
  - **[not re-fetched]** Its summary finding is that humans behave more selfishly and more "rationally" (closer to game-theoretic predictions) against computer players. It also says human behaviour depends on whether the computer's strategy is known. Verify against the paper.

### Inferences
- Frontier Outpost's disclosed vs blind manipulation directly tests whether these older findings still hold with LLMs and chat. The 2025–26 evidence is mixed. Dvorak et al. found a penalty when AI involvement was transparent. Anwar & Georgalos found no penalty once chat was available, and Mutzner et al. found no label effect in human-majority groups. Frontier Outpost is well placed to resolve this, because theft is a direct "exploitation" measure in the sense Karpus et al. use.
- Predicted pattern, which is a hypothesis and not a finding: in the disclosed condition, humans will steal from AI-labeled players more than from human-labeled players, while chat-based trust ratings may not differ.

### Gaps
- I did not fetch the full texts of Crandall 2018 or March 2021, so specific numbers from them are absent.

## 4. Lessons for Frontier Outpost: disclosure, matchmaking, bot detection cues, data quality, ethics, scaling

### Takeaway
The prior work gives concrete, reusable design patterns:
- **Partial disclosure:** tell players that AI is present but not which player.
- **Lobby with timeout and backfill:** match players in a lobby and fill empty seats when no human arrives.
- **Typing-speed latency equalization**
- **Fixed persona prompts**
- **Short rounds** for viral scale
- **Attention and presence checks**
- **Pre-registered process metrics**

The biggest risks are prompt confounds, timing and style tells, cover-story doubt, and a human-to-AI ratio that shifts when the bot backfill is used.

### Cited Findings
**Disclosure conditions**
- There are three tested disclosure models:
  - **Full deception:** false labels (Ishowo-Oloko 2019).
  - **Base-rate disclosure:** "either a human or an AI" (Jones & Bergen 2025; Human or Not).
  - **Presence disclosure:** "one player is an AI, not which" (Time to Talk).

  Sources: [Ishowo-Oloko 2019](https://www.tse-fr.eu/sites/default/files/TSE/documents/doc/by/bonnefon/bonnefon_behavioural.pdf); [Jones & Bergen 2025](https://arxiv.org/html/2503.23674); [Time to Talk](https://arxiv.org/html/2506.05309v2)
- Opaque delegation removed the payoff loss that transparent AI involvement caused (0.71 vs 0.69) — [Dvorak et al. 2025](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11997303/)
- 18.6% of participants doubted a "human"/"AI" cover story in mixed groups — [Mutzner et al. 2026](https://arxiv.org/html/2601.20487v1)

**Matchmaking when there are too few humans**
- **Jones & Bergen:** an online lobby, a no-repeat-pairing rule, and a 5-minute timeout to the exit survey — [arXiv 2503.23674](https://arxiv.org/html/2503.23674)
- **Deliberate Lab** (Google, open source):
  - lobby cohorts that can be transferred mid-experiment, for example into gender-balanced groups
  - presence detection, plus a "boot" control to replace unresponsive participants
  - Prolific integration
  - LLM agents as participants or mediators via any Chat Completions API
  - 75% attention-check pass rate over 12 months

  [arXiv 2510.13011](https://arxiv.org/html/2510.13011); [GitHub PAIR-code/deliberate-lab](https://github.com/PAIR-code/deliberate-lab)
- **Human or Not** did not publish its human-to-bot pairing ratio — [arXiv 2305.20010](https://arxiv.org/pdf/2305.20010)

**Bot detection cues**
- **Latency and typing:**
  - Human or Not used an artificial typing delay — [arXiv 2305.20010](https://arxiv.org/pdf/2305.20010)
  - Time to Talk delayed about 1 second per word, but its timing variance stayed lower than humans' — [arXiv 2506.05309](https://arxiv.org/html/2506.05309v2)
  - Deliberate Lab found that fast LLMs dominated chats, so it added a words-per-minute setting — [arXiv 2510.13011](https://arxiv.org/html/2510.13011)
- **Style:**
  - Message length: 10.7 vs 4.0 words — [Time to Talk](https://arxiv.org/html/2506.05309v2)
  - "Too perfect" grammar and answering icebreakers first — [DoppelBot](https://arxiv.org/pdf/2608.30948)
  - Language switching and sub-word tasks — [Human or Not](https://arxiv.org/pdf/2305.20010)
  - Jailbreak and strange inputs were the most accurate probes — [Jones & Bergen](https://arxiv.org/html/2503.23674)
- **Context:**
  - Bots only know what was said in chat, and humans ask embodiment questions — [DoppelBot](https://arxiv.org/pdf/2608.30948)
  - Mentioning the game UI or timer signals that a player is human — [Human or Not](https://arxiv.org/pdf/2305.20010)

**Data quality**
- Similar payoffs can hide different strategies, so record and analyse process, not just outcomes — [Qian et al. IUI 2026](https://arxiv.org/html/2509.09071v4)
- Subjective human ratings diverged from objective scores — [Siu et al. 2021 Hanabi](https://papers.neurips.cc/paper_files/paper/2021/file/86e8f7ab32cfd12577bc2619bc635690-Paper.pdf)
- A participant pool of non-native English speakers may affect detectability — [Time to Talk](https://arxiv.org/html/2506.05309v2)
- Undergraduates' shared campus context may have helped their detection — [Jones & Bergen](https://arxiv.org/html/2503.23674)
- LLM-judged ethics labels were internally inconsistent — [Survival Games](https://arxiv.org/html/2505.17937v2)

**Ethics**
- Jones & Bergen had IRB approval, debriefed participants after every game, and got consent for public transcript release — [arXiv 2503.23674](https://arxiv.org/html/2503.23674)
- Ishowo-Oloko et al. used outright deception and called for ethical scrutiny of letting machines hide their nature — [TSE PDF](https://www.tse-fr.eu/sites/default/files/TSE/documents/doc/by/bonnefon/bonnefon_behavioural.pdf)
- DoppelBot found that students were unsettled when bots inferred personal preferences, which raises privacy issues for personalized agents — [arXiv 2608.30948](https://arxiv.org/pdf/2608.30948)
- Human or Not filtered bot output through a moderation service — [arXiv 2305.20010](https://arxiv.org/pdf/2305.20010)

**Scaling**
- Human or Not reached 1.5M users and more than 10M conversations in one month as a free, no-login game with 2-minute rounds — [arXiv 2305.20010](https://arxiv.org/pdf/2305.20010)
- A controlled lab-style study is roughly 284 people for 1,023 games — [Jones & Bergen](https://arxiv.org/html/2503.23674)
- Deliberate Lab case studies reached N=1,000 (250 groups of 4) — [arXiv 2510.13011](https://arxiv.org/html/2510.13011)
- Time to Talk used 93 humans across 33 games — [arXiv 2506.05309](https://arxiv.org/html/2506.05309v2)

### Inferences
- **Disclosure design.** A 3-level factor (blind / presence-disclosed / identity-labeled) is supported by precedent. If true identity is crossed with stated identity, as in Ishowo-Oloko, ethics review needs a deception and debrief plan. "Blind" here should mean presence-disclosed, as in Jones & Bergen and Time to Talk, which avoids outright deception.
- **Backfill.** Bot backfill for missing humans changes the human-to-AI ratio, and so the base rate that detection accuracy depends on. Log the actual ratio per match, keep it fixed per condition where possible, and do not let backfill frequency vary with time of day across conditions.
- **Equal deadlines are not enough to hide AI.** Frontier Outpost should also add typing-speed and jitter models to chat, add human-like timing variance to actions, and cap message length. Otherwise detection will measure tells, not trust calibration. The alternative is to keep these tells deliberately and study them as a factor.
- **Personas.** Fix one persona prompt per condition and publish it. Without a persona, detection results are not comparable to Jones & Bergen's.

### Gaps
- No source reported a principled human-to-bot ratio or backfill policy for public games. Human or Not did not disclose its ratio.
- I found no published attrition rates for real-time multi-human games with LLM agents, apart from Deliberate Lab's attention-check rate.

## 5. Does any existing project already do what Frontier Outpost proposes?

### Takeaway
I found no project that combines all of Frontier Outpost's elements: humans and LLM agents in structurally identical seats, a multi-player scarce-resource game with give, steal and guard plus chat, a blind vs disclosed manipulation, and an open agent API. The closest matches each cover two or three of these elements.

### Cited Findings
- **Survival Games (2025):** almost the same mechanics (scarce food, give, steal, eat), but no live humans and no chat-based trust measures — [arXiv 2505.17937](https://arxiv.org/html/2505.17937v2)
- **Time to Talk (EMNLP Findings 2025):** humans and an LLM agent in the same seat, chat, and presence-disclosed identity. But it is Mafia with no resource mechanics, has one agent per game, and is not an open API — [arXiv 2506.05309](https://arxiv.org/html/2506.05309v2)
- **Deliberate Lab (Google, 2025):** open-source infrastructure for real-time humans plus LLM agents with lobby, replacement and Prolific support. It is chat- and stage-based, not a spatial resource game, but it is the closest *platform* — [arXiv 2510.13011](https://arxiv.org/html/2510.13011)
- **Mutzner et al. 2026:** a mixed human–bot public goods game with a human vs AI label, but the bot was scripted and there was no chat or stealing — [arXiv 2601.20487](https://arxiv.org/html/2601.20487v1)
- **Anwar & Georgalos 2026:** humans vs GPT-5.2 with chat in a repeated prisoner's dilemma. It is 2-player only, and identity was always known — [arXiv 2603.15852](https://arxiv.org/abs/2603.15852)
- **DoppelBot (2026):** blind mixed-seat chat game focused on detection, with no resource dilemma — [arXiv 2608.30948](https://arxiv.org/pdf/2608.30948)
- **Project Sid:** its architecture supports real-time human interaction in Minecraft, but the published study is agent-only — [arXiv 2411.00114](https://arxiv.org/abs/2411.00114)
- **AI Diplomacy:** an open-source multi-LLM deception arena. Human participation was not confirmed in the visible text — [Every](https://every.to/diplomacy)
- **Cicero:** a real mixed game (Diplomacy) with undisclosed AI, but a single purpose-built agent, not LLMs as a class, and no disclosure manipulation — [PubMed](https://pubmed.ncbi.nlm.nih.gov/36413172/)

### Inferences
- **Novelty.** The defensible novelty claim is the *combination*: multi-human plus multi-LLM equal seats, theft as an exploitation measure, chat, a disclosure manipulation, and a cross-model open API. No single element is new on its own.
- **Reuse.** Building on Deliberate Lab for matchmaking, Prolific and agent plumbing, or at least copying its patterns, could save engineering time. Citing Survival Games and Time to Talk as the nearest neighbours would pre-empt reviewer objections.

### Gaps
- Search was not exhaustive (about 45 tool calls). I did not check GitHub or itch.io indie projects, Agent Village, AI Town forks that let humans join, Concordia-based human studies, or 2026 CHI and CSCW proceedings directly. A closer match could exist there.
- Before claiming novelty, run targeted searches on arXiv cs.HC 2025–26 for terms such as "human-agent", "mixed population", "hybrid society" and "resource dilemma".
