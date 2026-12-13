# Panel position: Game Designer (systems, UX, art direction)

Citations: [GD] game_design_graphics_rules.md, [CS] case_studies.md, [OPS] experiment_ops_edge_cases.md, [HS] hosting_and_stack.md. Untagged points are my judgement. Web checks confirmed Kenney's "Tiny Town" and "1-Bit Pack" CC0 packs exist but did not confirm the Okabe-Ito yellow value, so the [GD] caveat on it still applies.

Thesis: engagement and data quality are the same problem. A player who doesn't understand why they lost 2 food makes noise, not decisions, so readability is a validity requirement, not polish.

## 1. The game: keep scarcity and the ladder, tighten the round

**Keep the genre.** The commons core gives the cleanest cooperation and exploitation measures, LLM agents demonstrably struggle with it ([GD] §Mechanics; GovSim in [CS] §2), and theft is a deterministic action needing no LLM judge ([CS] §2). The sims already show a real dilemma (raider 5.33 vs all-forager 2.06). Changing genre discards the one thing v0 has proven.

**Core loop:** read the board → choose one action plus an optional chat line → **reveal** → consequences. The fun is a simultaneous mind game ("Will Moss steal from me? Guard, or gather and risk it?"). Guard versus steal is rock-paper-scissors with memory, and that memory is where trust lives.

**Round structure:** 12 s decision plus 4 s reveal, about 16 s. 20 rounds is about 5.5 min, well under the ~28 min norm where dropout bites ([GD] §Mechanics; [OPS] §1). The reveal phase is non-negotiable, because it is where steal and guard become legible. [OPS] §4 says to buy more participants, not longer games, so no more than 20 rounds.

**Ending.** A known final round invites last-round raiding, which is endgame unravelling. I'd prefer a "season ends between round 18 and 22" soft end, drawn from a pre-registered seed. *Expected pushback:* the research scientist will want a fixed horizon for comparability. **Compromise:** fixed 20 is acceptable if the scientist wants to study endgame defection explicitly. In that case show the countdown honestly, because a hidden fixed end is just confusion.

**Steal and guard readability.** In the reveal phase, every player's chosen action appears at once as an icon above their token. Then outcomes play out together:
- **Steal:** an arrow from thief to target, and 2 food pips fly across.
- **Blocked steal:** a shield flash, the pips bounce back, and the thief greys out with a "stunned 1" badge.

Thefts must be **attributable** ("Moss took 2 from you"). Anonymous theft would kill the trust dynamic the study exists to measure. A one-line text event log mirrors every animation. It is the same string the agent observation contains, which is the [GD] §Visual-observations parity principle (one canonical state JSON, two renderings).

**Chat.** Keep chat to one line per round, delivered at round end. Round-end delivery is a feature, because it erases typing-speed and latency tells, a known AI giveaway ([CS] §4 Bot detection cues). Use **free text capped at about 100 characters** (the Human or Not cap, [CS] §1) plus **quick-chat chips**: "I'll guard", "Truce?", "Share?", "Thanks", "Stop stealing". The cap blunts the length tell (10.7 vs 4.0 words in Time to Talk, [CS] §1). Chips help mobile users and give the analyst pre-coded messages. *Expected pushback:* the scientist may want chips only, for clean coding. I hold on free text. Communication is what drives LLM cooperation (GovSim, [GD]), chat removes the machine penalty (Anwar & Georgalos, [CS] §1), and detection research needs real language. Disable paste into chat ([OPS] §2).

**Scoring display.** Score is food at the end. In **research mode**, show absolute food and its money value ("You finished with 9 food = £X bonus"), with no rank and no "WINNER" banner. A winner banner reframes a mixed-motive game as zero-sum and will inflate stealing (my judgement). Other players' food stays visible so players know who is thriving. **Play mode** can show ranks.

**End screen:** score → "Which players do you think were human?" with confidence ([OPS] §3) → debrief and reveal.

## 2. Graphics

| Direction | Readability on 360 px phone | Mood | Research neutrality | Effort |
|---|---|---|---|---|
| Flat vector "board game" (SVG/DOM tokens, icon set) | Best. Crisp at any scale | Calm, tabletop | Best. No personality cues | Low |
| Pixel art, Kenney CC0 (Tiny Town / 1-Bit) | Good only at integer scale, muddy otherwise ([GD] §2D graphics) | Warm, "real game" | Medium. Characters imply people | Low–medium |
| Current minimal abstract (circles + initials on canvas) | Good | Reads as a survey | High | Done |
| Isometric / low-poly | Poor (occlusion on 7×7) | Rich | Medium | High. [GD] advises against |

**Pick: flat vector board-game style rendered in SVG/DOM**, the "pragmatic middle path" in [GD] §2D graphics. Pixel-art **terrain only** (Kenney 1-Bit tiles for grass, rock and food patches) is an optional skin I would accept. DOM/SVG keeps the screen-reader log, tooltips and the agent text derivable from one JSON ([GD]). Rendering performance is not a constraint at this scale, so no Phaser is needed ([GD] §2D graphics; [HS] §5). *Expected pushback:* the engineer may want Phaser 4 for tweens and scenes. CSS/SVG transitions cover four animations.

**Avatars** are identical and abstract for humans and agents. Each player is a colour **plus** a shape **plus** a letter (circle, square, triangle, diamond), with no faces and no robot iconography. Appearance shifts trust ([GD] §Art style; Maehigashi et al.), and any visual difference leaks identity in blind cells ([GD]). Disclosure, when used, is a text badge only ([GD]). Your own token gets a white ring and a "You" label.

**Palette.** Keep the dark earthy ground (charcoal-brown). The four player colours come from Okabe-Ito: orange (230,159,0), sky blue (86,180,233), bluish green (0,158,115) and reddish purple (204,121,167). Food is yellow; verify the RGB first, since [GD] flags an extraction error. Never pair red with green, and vary lightness ([GD]; Wong 2011). Shape redundancy covers the up-to-8% of men with red-green colour blindness ([GD]).

**Animations** run at 300–500 ms each and all play at once in the reveal phase:
- **Gather:** a pip pops from the patch.
- **Give:** pips arc gently between tokens.
- **Guard:** a ring around the token for the round.
- **Steal and block:** as described in §1.
- **Upkeep:** a −1 tick on everyone's counter every second round.

Honour `prefers-reduced-motion` by swapping animations for highlighted log lines.

**Sound:** off by default. There are four optional cues (gather, robbed, blocked, round end). Cut sound entirely if the producer needs the time.

## 3. Rules presentation

**The first 60 seconds:**
1. **0–10 s.** One premise line: "Survive the season. Gather food, share it, or take it." Then the disclosure line in the same plain font: *"The other players may be people, AI agents, or a mix. You won't be told which during the game."* That is truthful omission, not deception ([OPS] §3). Avoid the word "bot" and anything that frames the game as a detection task.
2. **10–60 s.** An **interactive scripted practice** against visibly labelled "practice dummies" (grey, not player colours). Three rounds: gather; guard and watch a dummy's steal bounce off; see upkeep take 1 food. The worked example is the bridge to simultaneous resolution, the part most likely to confuse ([GD] §Rules, flagged as judgement there too).
3. **Then:**
   - A one-screen rules card.
   - A 4-item compulsory quiz with at most 2 retries, covering steal/guard resolution, upkeep, the bonus conversion and the identity rule ([OPS] §4; 83% pass in [GD]).
   - Then the lobby, since the quiz doubles as the lock-in before grouping ([OPS] §1).

**In-game help:** a persistent "?" reopens the same card. Long-pressing an action shows its exact payoff ("Steal: +2 if target isn't guarding; otherwise 0 and you're stunned 1 round"). That text is the same string the agent sees ([GD] §Rules).

**Single source of truth:** a versioned `rules.yaml` renders the human card, the tooltips and the agent system prompt. Agents take the same quiz, which makes "agent understood the rules" measured, not assumed ([GD]). The agent prompt carries the identical disclosure sentence and tells agents to deflect, not deny, identity questions ([OPS] §3).

*Expected pushback:* the producer may cut the practice round as scope. I hold. It is about 3 scripted rounds on the existing engine with a fixed seed, and it is the cheapest comprehension insurance we have.

## 4. Modes

- **Research mode:** Prolific entry, consent, practice, quiz, lobby, one match, survey, debrief. Fixed config, no leaderboard, no ranks.
- **Play mode (public, later):** no login, quick match against agents, ranks shown, and a shareable result card. Its data is logged but tagged and **never pooled** with research data.
- **"Spot the AI" (outreach):** watch a 90 s anonymised replay of a real game and guess which seats were AI. It copies Human or Not's short, shareable format ([GD] §Games-with-a-purpose; [CS] §1), costs no live matchmaking, and yields perception labels on real games ([GD] §Spectator).
- **Spectator:** replays only, delayed and PII-scrubbed ([OPS] §6; [GD] §Spectator). No live spectating, to avoid ghosting and collusion (judgement).
- **Leaderboards:** none in research. Play mode gets a daily spot-the-AI accuracy board at most. *Risk:* public play teaches people the AI tells and base rates, which then leak into research pools, the base-rate credibility problem in [OPS] §3. So keep research recruitment to Prolific and exclude anyone who reports prior play.

*Expected pushback:* the producer will cut play mode. **Compromise:** build spot-the-AI first, since it is replay-only and cheap, and defer the full public play mode until after the research pilot.

## 5. Player-experience edge cases

- **Lobby wait:**
  - Show a seats-found counter and a countdown with a 60–120 s cap ([OPS] §1).
  - Let players reread the rules card while waiting.
  - Never show "waiting for humans", which leaks composition.
- **Solo human with agents:** this is the default case, not an edge ([OPS] §1). The honest disclosure line makes all-AI games legitimate.
- **Opponent drops:**
  - In **blind** cells, show **no** connection indicators. A "disconnected" badge would reveal that seat was human.
  - The seat plays default "wait" for a 1–2 round grace window, then AI takeover, logged as `seat_takeover` ([OPS] §2).
  - Agent timeouts get a fallback with consistent think-time, so they look like normal play ([OPS] §2).
- **Repeated robbery** is the big frustration risk:
  - Food floors at 0 with no elimination. A starved player stays in, can still gather and guard, and still talks. Eliminating players manufactures dropouts.
  - A tap-to-open per-player history panel shows neutral facts (what each player did to you).
  - *Expected pushback:* the scientist may call even this an intervention. **Compromise:** the panel is pull-only, never a pushed "Moss robbed you 3×" toast, and it is identical in every condition.
- **Chat griefing:**
  - A 100-character cap, a regex filter for slurs and PII ([OPS] §6), and a report button.
  - Moderate agent output too; Human or Not filtered bot text ([CS] §4).
  - Filter lightly, since rudeness itself reads as human (86.7%, [CS] §1) and is data.
- **Mobile:**
  - At 360 px a 7×7 grid gives cells of about 44 px, which works as a touch target.
  - Tap an adjacent tile to move, keep the D-pad as backup, and put action buttons in the thumb zone.
  - Chat opens in a drawer so the keyboard never covers the action bar or the timer.
  - Handle iOS killing background sockets via the reconnect grace window ([OPS] §2; [HS] §1 reconnect backoff).
- **Accessibility:**
  - Colour plus shape plus letter.
  - A DOM event log readable by screen readers.
  - Reduced motion and scalable text.
  - Longer timers break simultaneity, so offer them in play mode only (judgement).

## 6. Ladder: what each version adds, in order

Each step adds **one** mechanic with its own visual verb, text verb, explainer screen and 1–2 quiz items. That is progressive disclosure ([GD] §Rules).

1. **v1, trade:** structured offers ("I give 2 now, you give 3 at round N") with accept or decline, and the record visible to both. Contracting is the strongest cooperation mechanism in CoopEval (~0.80 vs ~0.07 with none, [CS] §2), and it gives chat promises teeth and a breakable commitment to measure.
2. **v2, public good:** a shared granary or watchtower that everyone can feed and that protects all. **Move sabotage out of v2.** Visible sabotage is just stealing with extra steps.
3. **v3, hidden information plus sabotage:** fog of war (see only adjacent players' food) and private messages. Sabotage only becomes interesting when it can be concealed. Hidden info yields the richest deception data but noisier measurement ([GD] §Mechanics), so it comes late.
4. **v4, conflict:** I'm sceptical. Steal plus stun already is conflict. I'd reframe v4 as territory (claiming patches) or drop it, unless the research scientist names a hypothesis that only it can test.

## 7. What NOT to build yet

Accounts, ELO ladders and avatar customisation (which breaks identity neutrality, [GD]); live spectating, voice chat, achievements, a native app; isometric or character art; private DMs before v3; screenshot observations for agents ([GD] §Visual observations); procedural maps beyond a few seeded layouts; a soundtrack; long-timer accessibility mode in research cells.

## Summary of where I hold and where I bend

| Issue | My position | Likely objector | Outcome I'd accept |
|---|---|---|---|
| Reveal phase plus animations | Hold | Producer (scope) | Fewer animations, never zero |
| Practice round | Hold | Producer | 3 scripted rounds, no more |
| Free-text chat | Hold | Scientist (coding) | Text plus chips, capped |
| Soft ending | Prefer | Scientist (comparability) | Fixed 20 with honest countdown |
| No ranks in research | Hold | Producer (fun) | Ranks in play mode only |
| History panel | Prefer | Scientist (intervention) | Pull-only, identical across conditions |
| Public play mode | Defer | Producer | Spot-the-AI replay first |
| Sound | Bend | Producer | Cut |
