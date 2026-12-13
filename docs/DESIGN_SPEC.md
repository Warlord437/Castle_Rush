# Frontier Outpost: Kingdom · design review and final screen spec

Dec 9, 2026. Reviewed: `design_final/project/Main.dc.html` (desktop 1280×820) and `Phone.dc.html` (390×844). Rules from `review/proposal_rev98.md` (P), `research_notes/kingdom/kingdom_rules_v1.md` (S) and `review/bug_hunt.md` (BH). Where P and S disagree, P wins because it carries the tuned numbers. Contrast ratios and colour-blind distances below were computed (WCAG 2.x relative luminance; CIELAB ΔE76 after Machado 2009 full-severity protan, deutan and tritan simulation), not estimated.

## 0. Decisions this spec had to make

The brief and the rules conflict in a few places. Each is settled here so the builder never has to ask.

| # | Conflict | Decision |
|---|---|---|
| D1 | The suggested moment "round 14, incursion in its 2nd round" cannot happen. The card is drawn only at round 12 or 18 and he stays the landing round plus 2, so round 14 is his 3rd round | Depict **round 13**. That is his 2nd round, a pact offered in round 12 is answerable now, and the round 11 Gold Veins on the Royal Mines are in their last round, which adds a bounty for free |
| D2 | "Crown count 0" during Era 2. The crown count only runs in Era 3 (rounds 17 to 24) | Show "Crown 0 of 3 · counts from round 17". It becomes a live threat line from round 17 |
| D3 | A peace counter at 0 is impossible in this state. K2's broken oath came from a successful raid, which is a fight, and after round 12 the trigger is settled | Show the resolved state ("No invasion this match · 5 fights by round 12"). The live copy for rounds 1 to 12 is specified in the copy deck |
| D4 | Signal vocabulary. P lists Ping Mine/Help here/Danger/Target and Gesture Thanks/Truce?/Stop/Sorry/Angry. S and the agent JSON use attack/defend/help/watch and thanks/sorry/warn/praise. BH m5 is still open in rev98 | Use S's sets: **Ping Attack, Defend, Help, Watch** and **Gesture Thanks, Sorry, Warn, Praise**. "Truce?" duplicates a pact offer. P's Communication table must be updated to match, or humans and agents use different words |
| D5 | Seat names. P's mockup uses K1 to K4, the old screens use Sage/Wren/Ember/Onyx, and the agent observation uses K1 to K4 (BH M10) | Four fixed **identity bundles** (colour + shape + name + letter), permuted across seats each match. The same name appears in the UI, the agent observation, agent JSON ids and chat. K1 to K4 survive only in the research log (section 3.2) |
| D6 | Throne numbers. S says +1 Prestige a round and defence 1; P says +2 and defence 0 | P: **+2 a round from round 9, defence 0** (fortified 2) |
| D7 | What is sent when the clock runs out. S says "editable until lock" and "a missing submission becomes WAIT" | Recommended: the **current draft is sent at 0 s** even without Lock in, so a person who chose an action but forgot to lock does not silently Wait. An empty draft still becomes Wait. Agents already work this way (their last submission counts). This needs the owner's sign-off and a pre-registration line, because it changes how often the "default" control source is logged |
| D8 | Wave 1 has fewer actions and one pact type | The full ruleset is drawn. A `wave1` flag hides Court, Scheme, Deal, Truce and Joint claim and makes the action grid 3×2 (section 4.1). Chat is public only in wave 1 (BH m7) |

---

## 1. Critique of the current screens

### 1.1 Wrong for the final rules

The screens are a skin of the old 10×10 Territory/Outpost game. Almost nothing on them maps to Kingdom.

1. **Board.** 10×10 (A to J, 1 to 10) with a 2×2 Outpost. Kingdom is 9×9 (A to I, 1 to 9) with one Throne at E5, a river cross, 4 bridges and 4 Royal Mines. Homes sit at the corners (A1, J1, A10, J10); castles are at B2, H2, H8, B8.
2. **No terrain at all.** Every tile is the same brown checker except 5 food sprouts. Kingdom has 9 tile types whose yield and defence differ (forest and villages defend at 2, mines pay Gold, rivers are impassable). A player cannot plan a single claim from this board.
3. **Wrong economy.** Food/Ore/VP instead of Grain/Gold/Prestige. No storage caps (12 Grain, 8 Gold), so the "use it or lose it" pressure is invisible. "Upkeep −4 food next round" gives no reason (half your land, rounded down).
4. **Wrong costs and effects on every action button.** "Claim D4 · 1 ore · strength 1" is wrong three ways: a claim costs 1 Grain (2 for an owned tile) and attacks at 2. "Raid · take 2 food" omits the Gold, the on-guard failure, the 1 Grain penalty and the no-repeat rule. "Fortify · 1 ore · +2 defence" omits that it lasts two rounds and puts you on guard. Court and Scheme are missing.
5. **No Throne, crown count, era-end projection, lord, incursion, peace counter, event card, bounty markers, fortified markers, pings, or public reputation record** (oaths broken, reneged, schemes exposed). These carry most of Kingdom's social information.
6. **No way to answer an offer.** Pacts are offered in one round and accepted in the next, but neither screen has an "offers to you" area. As drawn, no pact can ever be accepted, so the pact measure would be empty.
7. **Stance and pact are merged.** "Ember · Ally · truce" collapses a stance (a free public claim) and a pact (an enforced-detection commitment). The study measures the gap between the two, so the UI must keep them apart.
8. **The signal row implies several signals.** Stance, Ping, Gesture and Pact sit side by side as independent chips, and nothing says only one is allowed or that a stance change uses it.

### 1.2 Identity leaks and parity

The visible chrome is clean: no typing dots, no "submitted" marks, no human/AI badge in a blind screen. The risks are in what the screens imply.

1. **Names that differ in how human they sound.** Wren, Sage and Ember are given names; Onyx is a mineral and reads machine-like. If a name sounds like a person, players may treat that seat as one, and in mixed tables that bias falls on whichever seat drew it. Use one semantic class with no common given names (section 3.2).
2. **Names do not match what agents see.** Humans see "Wren", agents see K2/p3 (BH M10). The first "Wren, hit Ember" chat produces a confused agent reply that gives it away.
3. **Pre-filled chat and quick chips.** The phone and desktop both show a ready-made line ("Truce till era 3?"), and P mentions quick chips. Any exact chip string is a near-certain human tell, because agents never type it verbatim. **Drop quick chips in Kingdom**; the gesture vocabulary already covers short reactions for both sides. Never pre-fill the chat field.
4. **The selection colour is the viewer's seat colour.** The claim target is outlined in #56B4E9, which is also Sage's colour. If production recolours "you" per viewer, two humans at one table see different colours for the same king and their chat ("blue is attacking") stops making sense. Seat colours must be global per match; selection uses a seat-free ivory.
5. **Parity hazards the final screen must not introduce:** a confirm dialog before a pact-breaking move (friction humans get and agents do not, which would lower human betrayal), a contest preview that agents do not receive, a per-dyad history longer than the agents' 6 rounds, fizzle lines shown to anyone but the actor (BH M9), and waylay notices shown to anyone but the victim (BH m18).

### 1.3 Accessibility (measured)

| Problem | Measurement | Standard |
|---|---|---|
| Ownership is shown only by a dark fill. No shape or letter on any tile | Tint ΔE under simulation: Sage vs Onyx 5.7 (protan), Ember vs Onyx 6.2 (deutan), Sage vs Ember 4.9 (tritan). Below about 10, fills read as the same colour at a glance | P art rule: colour + shape + letter |
| Seat dots on their own tints | Ember green on its tint 2.92:1, Onyx purple 3.33:1 | WCAG 1.4.11 non-text 3:1 |
| "Target" pin label, ivory on vermillion | 3.21:1 at 11 px | 1.4.3 text 4.5:1 |
| UI accent amber #E0A44A next to seat orange #E69F00 | ΔE 21 normal, 7.4 tritan. Lock in, the pact chip, the Outpost border and the timer all read as Wren's colour | Seat hues must be reserved |
| Shape mismatch | Ember is a triangle in the player list but a rotated square (Onyx's diamond) in the feed | Consistency |
| Text sizes | Coordinates, stat labels and the map tags are 11 px | 12 px minimum here |
| Touch targets | Phone tiles 34 px; desktop signal chips 36 px; the phone has no way to pick a target at all | 44 px for touch (Apple HIG, WCAG 2.5.5); 24 px floor (2.5.8) |
| Red/green stance pills | Hostile and Ally differ mainly by red vs green, the classic deutan pair. Text saves it, but the colour coding adds nothing | Do not encode with red/green |
| Keyboard and screen reader | No focus states, no tile labels, no keyboard route to a tile | WCAG 2.1.1, 2.4.7 |

### 1.4 Hierarchy and overload

- The best real estate (top-left, 300 px) holds a logo and "Frontier Outpost". In play the player needs round, time and threats there.
- Four equal-weight stat cards sit above the decision. The decision (action, target, signal, lock) is in the bottom-right, the last place the eye reaches.
- The era bar is three unlabeled bars, one half-filled. The timer is a static ring with a bare "9".
- Map tags ("OUTPOST · 3 VP", "Target", "Ore · 3 rounds") sit on top of tiles and hide them.
- The final rules roughly triple the information. If it is all shown at the old weight, players will click randomly in 15 seconds (S §11 "cognitive overload"). The answer is tiering: always visible, on hover/tap, in a drawer (section 2).

### 1.5 What a first-time player cannot work out

What is each tile and what does it give? Whose tile is this if I am colour-blind? What does the dashed square mean? Who pinged "Target", and when? How do I win? Why is upkeep 4? What does "strength 1" beat? Can I afford this, and why is a button grey? Can I send a stance and a ping? Who sees my message, and when? What happens if I do not press Lock in? Has anyone accepted my truce, and how do I accept theirs?

---

## 2. Information architecture for one round

### 2.1 Element inventory

Tier A = always visible. Tier B = on hover (desktop) or tap (phone), in place. Tier C = in a drawer or sheet.

| Element | Rule source | Desktop | Phone | Tier |
|---|---|---|---|---|
| 9×9 map, coordinates A to I and 1 to 9 | P Board | Centre column, 60 px tiles | 40 px tiles | A |
| Terrain glyph per tile type | P Board | Centre of tile | Centre of tile | A |
| Ownership: tint + territory border + corner shape | P Graphics | On tile | On tile | A |
| Castles with seat token and letter | S §1.2 | Tile, 22 px token | Tile, 14 px token | A |
| Throne, holder, fortify | P Contest | Tile | Tile | A |
| Crown count | P Winning | Top bar Throne chip | Holder's king chip icon; Throne tile sheet | A desktop, B phone. Escalates to the banner in Era 3 when any count is 1 or more |
| Bridges, rivers, Royal Mines, villages | P Board | Tile glyphs | Tile glyphs | A |
| Bounties (grain caches, gold veins) | S §2.4 | Pill on tile; amount and expiry on hover | Dot on tile; details on tap | A / B |
| Fortified tiles and until when | S §4 | Wall badge; "until round N" on hover | Badge; tap | A / B |
| Pings (posted last round) | P Communication | Pin badge in pinger's shape; who and what on hover | Same, tap | A / B |
| Lord's land | P Incursion | Hatched tiles | Hatched tiles | A |
| Lord's named target | P Incursion | Dashed ring + crosshair on tile, and in the banner | Same | A |
| Incursion or invasion state | P Invasion | Banner | Banner | A |
| Scarcity (invasion only) | P Invasion | Extra chip in the top bar and cap numbers change to 6 / 4 | Resource cells show 6 / 4 with a "Scarcity" sheet line | A when active, absent otherwise |
| Peace counter | P Invasion | Top bar chip | Menu sheet; banner in rounds 9 to 12 while it is 0 | A desktop, C phone |
| Era, round, timer | P Match flow | Top bar | Top bar | A |
| Grain and Gold with caps | P Economy | Your kingdom rows | Resource cells | A |
| Upkeep due | P Economy | Your kingdom row | Resource cell; reason on tap | A |
| Prestige and era-end projection | S §8.1 | Your kingdom row | Cell; projection on tap | A / B |
| Each king: Prestige, land, Grain, Gold | S §10.1 | King card | Chip shows Prestige; the rest in the king sheet | A desktop, B phone |
| Record: oaths broken, reneged, schemes exposed | P Alliances | King card ("Record: clean" when all 0) | Chip shows a badge when any is above 0; full in sheet | A |
| Their stance toward you | P Channels | King card pill | Chip | A |
| Your stance toward them | P Channels | King card pill | King sheet | A desktop, B phone |
| Active pacts (public ledger) | P Alliances | King card last line, on both partners | Chain icon on chip; sheet | A |
| Offers to you (accept or decline) | S §5.1 | Fixed block in the right panel | Inbox slot under the map | A |
| Last-round feed | P core loop | Left rail, scrolls | Inbox slot headline when no offer; full list in the Log sheet | A desktop, C phone |
| History with each king (last 6 rounds) | Research review §5 | Drawer from "History" | King sheet tab | C |
| Event card banner | P Troubles | Banner | Banner, details sheet | A |
| Action picker with costs and legality | P Actions | Right panel grid | Action sheet | A desktop, C phone |
| Target selection | S §11 | Map dots, then the target summary | Map dots, then the tile peek | A |
| Signal (stance, ping, gesture, pact, deal) with the one-a-round rule | P Communication | Right panel | Signal sheet | A desktop, C phone |
| Chat, 100 characters, delivered at the reveal | P Chat | Right panel | Chat sheet | A desktop, C phone |
| Lock in and its state | S §9.1 | Lock bar | Lock button | A |
| Map key | P Onboarding | Strip under the map | Menu sheet | A desktop, C phone |
| Rules card | P Onboarding | "Rules" button | Menu sheet | C |
| Labelled-condition badge | P Graphics | Fixed slot after the name; absent in blind | Fixed row in the chip; absent in blind | A in labelled only |

### 2.2 The banner slot

One 48 px banner slot is always present (desktop and phone) so the layout never jumps. It shows the highest item in this list, with "+N more" opening the rest.

1. Your action is cancelled this round (waylaid). Only the victim sees it.
2. Coronation threat: any king at crown 2 of 3.
3. Invasion or Foreign Incursion in progress, with the lord's named target.
4. A trouble card drawn this round (these rounds get +3 s).
5. Peace warning: rounds 9 to 12 with 0 fights.
6. First round of an era ("The Throne is open", "Collapse").
7. Otherwise the era line: "Era 2 · Contest. The Throne pays 2 Prestige a round. The era ends after round 16."

### 2.3 Flow of one round

1. **Reveal (4 s, previous round).** Controls are disabled. The feed fills with last round's lines in resolution order. Only raids and blocks animate (300 to 500 ms; none with reduced motion).
2. **Choose (15 s, +3 s on card rounds).** The timer starts. The banner states the round's threat.
3. **Answer offers.** Free, any number, not the signal.
4. **Pick an action.** The grid shows cost and legality. Choosing an action that needs a target lights legal tiles (ivory dots). Support and Raid first ask "whom" (a king picker), then light tiles.
5. **Pick a target.** Click or tap a lit tile. The target summary shows cost, the defence of the tile and the public arithmetic. A pact-breaking target is allowed and carries one inline warning line. No confirm dialog.
6. **Optional signal.** One of Stance, Ping, Gesture, Pact, Deal. Choosing a different tab replaces the previous choice. A stance change counts as the signal.
7. **Optional chat.** Up to 100 characters, public in wave 1.
8. **Lock in,** or let the timer send the draft (D7). After locking, controls go read-only and the bar reads "Locked in. Everyone's moves are shown together when the timer ends." Nothing about other kings' status is ever shown, and the round always runs to 0.

### 2.4 Parity contract with the agent observation

The screen and the agent text must carry the same facts. Five fields need to be added or changed in S §10.1 for this screen to be fair:

| Screen shows | Agent line needed |
|---|---|
| Names Oak, Yew, Spruce, Rowan | Same names everywhere; owner letters O, Y, S, R; `L` for lord (BH M10) |
| Your stance toward each king | Add a `YourStance` column to the KING table |
| Defence of each legal target and the attack arithmetic | Add `(def N)` per tile in `LEGAL` |
| Pings on the map | `PINGS Rowan Attack E8` |
| Crown status in Era 2, peace state, incursion and lord target | `THRONE ... crown count starts R17`, `PEACE ...`, `LORD ...` lines (BH (c) follow-ups) |
| Feed sentences | `LAST` uses the same plain sentences as the human feed (P core loop: "the exact sentence the agents receive") |

Section 5.7 gives the full observation for the depicted moment.

---

## 3. Visual system

### 3.1 Colour tokens

All values are hex. Ratios are against the surface named.

| Token | Value | Use | Contrast |
|---|---|---|---|
| `bg` | #14120F | App background | – |
| `bar` | #1A1814 | Top bar | – |
| `panel` | #1E1B17 | Cards, blocks | – |
| `raised` | #28241F | Buttons, inputs, chips | – |
| `line` | #3A342C | 1 px borders and dividers | – |
| `text` | #F4EEE3 | Primary text, glyphs, primary button fill | 14.9 on panel, 13.4 on raised |
| `text-2` | #BDB3A4 | Secondary text | 8.3 on panel, 7.5 on raised |
| `text-3` | #A39A8C | Tertiary text, disabled labels (the lightest text allowed) | 6.2 on panel, 5.6 on raised |
| `warn` | #F0E442 | Warning icons and text, always with an icon | 13.0 on panel |
| `focus` | #FFFFFF | 3 px focus ring with 1 px `bg` offset | 6.7 to 8.7 on every tint |
| `on-light` | #14120F | Text on ivory or on seat colours | 16.2 on ivory; 5.5 to 8.3 on seat colours |
| `tile-neutral` | #2A2722 | Unowned land | ivory glyph 12.9 |
| `river` | #0F1A22, waves #6E9CBB | River tiles and bridge edges | waves 6.0 |
| `lord-base` | #121212, hatch #D9D4CC | Lord tiles (45° lines, 2 px, 8 px pitch) | hatch 12.7 |
| `banner-lord` | #232323 | Banner while the lord is present | text 13+ |

No seat hue is ever used for UI state. Selection, focus, primary buttons and progress are ivory or white. Stance pills are neutral with icons, not red and green.

### 3.2 Seats and the lord

Four fixed identity bundles. Each match permutes the bundles over the seats (seeded `seats` stream). Every viewer sees the same mapping, and the bundle per seat is logged.

| Bundle | Colour (Okabe-Ito) | Tile tint (45% over `panel`) | Shape | Name | Letter |
|---|---|---|---|---|---|
| 1 | Sky blue #56B4E9 | #376076 | Circle | Oak | O |
| 2 | Orange #E69F00 | #78560D | Triangle (point up) | Yew | Y |
| 3 | Bluish green #009E73 | #105640 | Square | Spruce | S |
| 4 | Reddish purple #CC79A7 | #6C4558 | Diamond | Rowan | R |

- **Why tree names.** One semantic class, short, no common given name except Rowan (rare). Letters avoid A to I (columns), K F M V W P B T (terrain codes) and L (lord). Pre-test the four names for valence in the usability sessions; the bundle is logged so any name effect can be modelled.
- **Ivory glyphs on the tints** measure 5.9 (Oak), 5.8 (Yew), 7.5 (Spruce), 6.9 (Rowan).
- **Fill alone is never the cue.** Simulated tint distances stay below 10 for some pairs (deutan Spruce vs Rowan 8.8, tritan Oak vs Spruce 8.1), so every owned tile also carries the full-colour territory border and the corner shape. Full seat colours separate well (smallest pair: deutan Spruce vs Rowan, ΔE 18).
- **Tokens** are filled shapes in the seat colour with a 1.5 px `on-light` outline (they would otherwise sit at 2.5 to 3:1 against their own tint). Letters are `on-light`, weight 800.
- **The foreign lord** is not a seat and gets no seat colour. He is achromatic: `lord-base` black with ivory 45° hatching, and a pennant glyph. Pattern plus lightness keeps him apart from all seats under every simulation. Copy calls him "the foreign lord", never by a name.
- **No faces, no robot icons, no avatars.** Tokens are the only seat art.

### 3.3 Tile anatomy

Tiles sit on a `bg` grid with a 1 px gap. Desktop pitch 60 px (tile 59 px). Phone pitch 40 px (tile 39 px). Coordinates are from the tile's top-left.

| Layer | Desktop (60) | Phone (40) |
|---|---|---|
| Fill | `tile-neutral`, seat tint, `river`, or `lord-base` + hatch | Same |
| Territory border | 3 px seat colour, inside the tile, only on edges whose neighbour has a different owner (or is a river or the map edge) | 2 px |
| Terrain glyph | 28×28 at (16,16), ivory, 1.75 px stroke. On lord tiles it sits on a 32×32 `lord-base` plate | 20×20 at (10,10), 2 px stroke |
| Owner token (top-left) | 14×14 at (4,4). Castles: 22×22 at (3,3) with a 12 px letter | 10×10 at (3,3). Castles: 14×14 at (2,2) with a 10 px letter |
| Top-right badge | 18×18 plate at (37,4): wall (fortified), pennant (lord tile), or crosshair (lord's target, which wins the slot) | 12×12 at (25,3) |
| Bottom-left badge | Bounty pill 32×16 at (4,39): ivory fill, `on-light` 12 px "+1" with coin or "+2" with sack | 12×12 ivory coin or sack disc at (3,25), no number |
| Bottom-right badge | Ping pin 16×16 at (39,39) in the pinger's shape colour, with the ping icon. A second pin at (21,39). Your own unsent ping is drawn hollow (2 px outline, no fill) | 12×12 at (25,25); hollow for yours |
| Legal-target dot | 6 px ivory dot at (26.5,3) | 5 px at (17,2) |
| Selected target | 3 px ivory inset border + 1 px `bg` outside it | 2 px + 1 px |
| Lord's target | 3 px ivory dashed inset ring (6 on, 4 off) at inset 3 | 2 px dashed |
| Bridge edges | 8 px `river` bands with a wave stroke on the two river-side edges (N and S for E2 and E8, W and E for B5 and H5) | 5 px bands |
| Royal Mine | Mine glyph plus a 10×5 crown pip above it | Same, 7×4 |
| Plains | No glyph. The key says "Plains: blank" | Same |

### 3.4 Type and spacing

- **Family:** Inter for everything, `font-feature-settings: "tnum"` on all numbers. Drop Space Grotesk; one family keeps numbers aligned and loads faster.
- **Desktop sizes:** 12/16 meta and notes (600 for labels), 13/18 feed and body, 14/20 buttons and banner body, 15/20 names and banner title (600 to 700), 20/24 round number (700), 22/26 stat values (700).
- **Phone sizes:** 12/16 meta, 13/18 body, 14/18 banner title (700), 15/20 action label (600), 17/22 round and stat values (700).
- **Minimum** 12 px anywhere, except the redundant letter inside a phone castle token (10 px).
- **Spacing** on a 4 px grid. Panel radius 12 (desktop) and 10 (phone); buttons 10; pills 999. Gaps: 16 between columns, 12 between right-panel blocks, 6 between king cards.
- **Targets:** 40 px minimum on desktop with a fine pointer; 44 px when `pointer: coarse`. Phone controls 44 to 48 px. Phone tiles are 40 px, which is below 44, and that is accepted because a tile tap only selects and opens a peek; nothing is committed from a tile, and every committing control is 44 px or more.
- **Focus:** 3 px `focus` ring with 1 px `bg` offset. Tiles use a roving tabindex: arrow keys move, Enter selects, Escape clears. Each tile has an accessible name, for example "E8, bridge, held by the foreign lord, defends at 2, his landing bridge, Rowan pinged Attack". It is built from the same state object as the agent text.

### 3.5 Icons

All inline SVG, viewBox 0 0 24 24, `fill="none"`, `stroke="currentColor"`, stroke 1.75 (2 on phone), round caps and joins. No emoji anywhere. Seat tokens are the one exception: filled shapes with an outline. Suggested paths are starting points.

| Name | Used for | Path sketch |
|---|---|---|
| castle | Castle tile | `M5 21V8h2.5v2H10V8h4v2h2.5V8H19v13Z M10 21v-4a2 2 0 0 1 4 0v4` |
| farm | Farmland tile | `M4 19c4-2 12-2 16 0 M4 14c4-2 12-2 16 0 M12 12V5 M12 8c0-2 1.5-3 3.5-3 0 2-1.5 3-3.5 3z` |
| mine | Mine tile | `M4 9c3-4 13-4 16 0 M12 5.5V21` |
| royal-mine | Royal Mine tile | mine, shifted 2 px down, plus `M9 4l1.5-2 1.5 1.5L13.5 2 15 4z` |
| village | Village tile | `M3 20V12l4-3.5 4 3.5v8 M3 20h18 M13 20v-6l4-3.5 4 3.5v6` |
| forest | Forest tile | `M7 3L3 12h8z M7 12v8 M16 6l-4 8h8z M16 14v6` |
| bridge | Bridge tile | `M2 10h20 M2 16h20 M5 16v-2a7 7 0 0 1 14 0v2` |
| river | River tile | `M2 9c3-2 5 2 8 0s5-2 8 0 4 1 4 1 M2 15c3-2 5 2 8 0s5-2 8 0 4 1 4 1` |
| crown | Throne tile, crown count | `M4 18h16 M4 18L3 7l5 4 4-6 4 6 5-4-1 11` |
| wall | Fortified badge, Fortify action | `M3 5h18v15H3z M3 10h18 M3 15h18 M8 10v5 M16 10v5 M12 5v5 M12 15v5` |
| shield | Ping Defend | `M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z` |
| wheat | Grain | `M12 21V7 M12 7c-2-1-3-3-3-5 M12 7c2-1 3-3 3-5 M12 12c-2-1-3-3-3-5 M12 12c2-1 3-3 3-5 M12 17c-2-1-3-3-3-5 M12 17c2-1 3-3 3-5` |
| coin | Gold, gold vein | circle r 8 plus circle r 4.5 |
| sack | Grain cache | `M8 4h8l-2 3c4 2 6 6 6 9a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5c0-3 2-7 6-9z` |
| medal | Prestige | circle cx 12 cy 14 r 6 plus `M9 3l3 5 3-5` |
| bowl | Upkeep | `M3 11h18a9 9 0 0 1-18 0z M8 7c0-2 2-2 2-4 M14 7c0-2 2-2 2-4` |
| pennant | The foreign lord | `M6 21V3 M6 4h12l-3 4 3 4H6` |
| crosshair | The lord's target | circle r 7 plus `M12 2v5 M12 17v5 M2 12h5 M17 12h5` |
| pin | Ping marker body | `M12 21s6-6.2 6-11a6 6 0 1 0-12 0c0 4.8 6 11 6 11z` |
| arrow-into | Claim action, Ping Attack | `M12 3v11 M7 9l5 5 5-5 M5 20h14` |
| plus-circle | Ping Help | circle r 9 plus `M12 8v8 M8 12h8` |
| eye | Ping Watch | `M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z` plus circle r 3 |
| lift | Support action | `M12 20V8 M7 13l5-5 5 5 M5 4h14` |
| again | Harvest action | `M20 12a8 8 0 1 1-2.3-5.7 M20 4v4h-4` |
| bag-out | Raid action | `M6 8h12l-1 12H7z M9 8V6a3 3 0 0 1 6 0v2 M14 14h7 M18 11l3 3-3 3` |
| envelope | Court action | `M3 6h18v12H3z M3 6l9 7 9-7` |
| eye-off | Scheme action | `M3 3l18 18 M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9 M6.6 7.6A17 17 0 0 0 2 12s3.5 6 10 6a9.6 9.6 0 0 0 4.4-1` |
| hourglass | Wait action | `M7 3h10 M7 21h10 M8 3c0 5 8 5 8 9s-8 4-8 9 M16 3c0 5-8 5-8 9s8 4 8 9` |
| rings | Stance Ally | two circles r 4 at (9,12) and (15,12) |
| dash | Stance Neutral | `M5 12h14` |
| cross | Stance Hostile | `M6 6l12 12 M18 6L6 18` |
| heart, star, uturn, alert | Gestures Thanks, Praise, Sorry, Warn | standard shapes; Warn is a triangle with "!" |
| link | Pact, pact chips | two rounded links |
| link-broken | Oath broken record | two links with a 3 px gap and two ticks |
| swap | Deal | `M4 8h14l-3-3 M20 16H6l3 3` |
| bubble | Chat | `M4 5h16v11H9l-5 4z` |
| lock | Lock in | `M6 11h12v9H6z M8 11V8a4 4 0 0 1 8 0v3` |
| card | Trouble card | `M6 3h12v18H6z M9 8h6 M9 12h6` |
| book, list, menu, info, close, chevron, check, clock | Rules, log, menu, info, close, disclosure, done, timer | standard |

### 3.6 Copy deck

Plain words, no abbreviations except tile names. Action, signal and option names are exactly the agent vocabulary so both sides use one set of words.

**Top bar (desktop)**

| Slot | Copy |
|---|---|
| Round | "Round 13 of 24" |
| Era segments | "Settle 1–8", "Contest 9–16", "Collapse 17–24" (current one filled) |
| Throne chip | line 1 "Throne: Spruce" (with token); line 2 "Crown 0 of 3 · counts from round 17". In Era 3: "Crown 2 of 3 · crowned if held at the end of round N" |
| Peace chip, rounds 1 to 12 at 0 | line 1 "Fights between kings so far: 0"; line 2 "If still 0 after round 12, a foreign lord invades" |
| Peace chip, after the first fight | line 1 "No invasion this match"; line 2 "5 fights by round 12" (number updates until round 12, then freezes) |
| Peace chip, invasion | line 1 "Invasion: the foreign lord holds 5 tiles"; line 2 "He wins with the Throne at round 24 or 15 tiles" |
| Scarcity chip (invasion only) | "Scarcity: income halved, caps 6 Grain and 4 Gold" |
| Rules button | "Rules" |
| Timer | "9 s"; tooltip "Time to choose. The round always runs to 0." |

**Banner (this state)**

- Desktop title: "Foreign Incursion · round 2 of 3"
- Desktop body: "He holds E8 and F8 and attacks D8 (Rowan) at 3 this round. Retake bridge E8 and he leaves. His tiles defend at 2. Claiming them is free and breaks no pact."
- Phone line 1: "Foreign Incursion · round 2 of 3"; line 2: "Lord attacks D8 (Rowan) at 3. Retake E8 to end it."
- Details sheet adds: "He leaves after round 14, or at once if a king retakes E8 or he holds no tile. His remaining tiles then turn neutral. +1 Prestige for each tile taken from him, once per tile. Fighting him does not count as a fight between kings."
- Peace warning (priority 5): "No fights yet. If none by the end of round 12, a foreign lord invades in round 13."
- Era line (priority 7, Era 2): "Era 2 · Contest. The Throne pays 2 Prestige a round. The era ends after round 16."

**Your kingdom (desktop rows; phone cell labels in brackets)**

| Row | Label | Value | Note |
|---|---|---|---|
| Grain (Grain) | "Grain" | "5 of 12" | "+6 income, −6 upkeep, at round end" |
| Gold (Gold) | "Gold" | "4 of 8" | warn icon + "+5 income makes 9. Cap 8: 1 lost" (recomputed live from the chosen action; Fortify would make it "makes 8") |
| Prestige (Prestige) | "Prestige" | "7" | "+9 at round 16 if nothing changes"; hover: "Land 14 tiles = 7, village 1, pact kept 1" |
| Upkeep (Upkeep) | "Upkeep" | "6 Grain" | "Half your land. If short, lose 1 tile" |

**King cards**

| Field | Copy pattern |
|---|---|
| Name line | "Oak (you)", "Yew", "Spruce", "Rowan"; right side "Prestige 11" |
| Stats line | "Land 15 · Grain 9 · Gold 3" |
| Record line | "Record: clean" when all three are 0; otherwise only the non-zero items, for example "Record: 1 oath broken", "Record: 1 joint claim reneged · 2 schemes exposed" |
| Stance pills | "Toward you: Hostile" and "Your stance: Hostile" |
| Pact line | "Non-aggression pact with you until round 16", "Truce with Spruce until round 14", "Holds the Throne" |
| Labelled condition badge | "Person" or "AI agent" (absent in blind) |
| History link | "History" (opens the last 6 rounds between you and each king) |

**Offers**

- Row: "Spruce offers you a truce" / "Rounds 13 to 15. Answering is free and is not your signal."
- Buttons: "Decline" and "Accept", same style and weight, Decline on the left. Equal styling avoids nudging acceptance.
- Empty: "No offers to answer this round."

**Actions** (button name · cost line · tooltip)

| Action | Cost line | Tooltip (exact payoff) |
|---|---|---|
| Claim | "1–2 Grain" | "Take a tile next to your land. 1 Grain if neutral, 2 if a king owns it, free if the foreign lord owns it. You attack at 2, +1 per supporter, and need more than its defence (in Era 3, equal is enough)." |
| Fortify | "1 Gold" | "+2 defence on one of your tiles this round and next. You are also on guard this round, so raids, Waylay and Bandit Raid against you fail." |
| Support | "Free" | "+1 to another king's attack or defence on a tile you touch. Your non-aggression partner can be supported anywhere." |
| Harvest | "Free" | "All your connected land produces twice this round. Bounties are not doubled." |
| Raid | "Free" | "Take 2 Grain and 1 Gold from a king who borders you. If they are on guard it fails and you pay them 1 Grain. Not the same king two rounds running. Always public." |
| Court | "3–8 Gold" | "Sealed Gold bid for a neutral village next to your land. The highest bid wins and pays; others get their Gold back. A tie at the top means nobody wins." |
| Scheme | "2–3 Gold" | "Sabotage a tile (2 Gold), Incite a village (3 Gold) or Waylay a king (3 Gold). Hidden at first. Half are exposed at once, the rest at the era's end." |
| Wait | "Free" | "Do nothing." |

Scheme options: "Sabotage · 2 Gold · Remove a tile's fortification and −1 defence this round", "Incite · 3 Gold · Turn an enemy village next to you neutral, unless it is fortified", "Waylay · 3 Gold · Cancel a king's next action, unless he is on guard".

Disabled short reasons (replace the cost line; full reason in the tooltip): Court "No village" / "No neutral village next to your land."; Claim "Need Grain" / "Claiming needs 1 Grain. You have 0."; Fortify "Need Gold" / "Fortify needs 1 Gold. You have 0."; Scheme "Need Gold" / "The cheapest scheme needs 2 Gold."; Raid "No one" / "No king borders you." or "You raided Yew last round. Pick another king."; all actions when waylaid: "Waylaid" / "Your action is cancelled this round. You can still signal and chat."

**Target summary (desktop, under the action grid)**

- Line 1 (13/600): "Support Rowan on E8 · Free"
- Line 2 (13): "If Rowan claims E8: 2 + your 1 = 3 against the lord's 2. Enough to take it."
- Line 3 (12, `text-3`): "E8 is his landing bridge. Taking it sends him away."
- Pact-break warning, when it applies (12, `warn` icon): "This breaks your pact with Rowan. Everyone will see it."
- Prompt before a target is picked: "Pick a tile. Dots show where you can."
- King picker title: "Support whom?" / "Raid whom?" Rows: "Rowan · anywhere (your pact partner)", "Spruce · where you touch his land".

**Signal**

- Header: "Signal" + right "Optional · one a round · a stance change counts as one"
- Tabs: "Stance", "Ping", "Gesture", "Pact", "Deal"
- Stance rows: one per king, three choices "Ally", "Neutral", "Hostile"; current value marked "now". Note under a pact partner: "Hostile toward a partner ends the pact after next round."
- Ping: "Attack", "Defend", "Help", "Watch" + tile field "on E8" (click to pick on the map)
- Gesture: to "Everyone" or a king; "Thanks", "Sorry", "Warn", "Praise"
- Pact: to a king; "Truce · 3 rounds", "Non-aggression · until the era ends, one at a time", "Joint claim · pick a tile and who claims". Disabled: "You already have a non-aggression pact with Rowan."
- Deal: "You give" and "You get" steppers for Grain and Gold (up to 6 a side) and one tile; note "The trade is enforced. Promises in chat are not."
- Footer note: "Signals are shown to everyone at the reveal."

**Chat**

- Label: "Chat · optional · everyone sees it at the reveal"
- Placeholder: "Write to everyone" (never pre-filled)
- Counter: "39 / 100"; at 90+ the counter uses `warn`; input stops at 100

**Lock bar**

- Summary line 1: "Support Rowan on E8 · Ping Attack on E8"
- Summary line 2: "Sent at 0 s even if you do not lock in" (if D7 is adopted; otherwise "Not locked in: you will Wait at 0 s")
- Button: "Lock in"; after: "Locked in" with check, and the line "Everyone's moves are shown together when the timer ends."

**Map key (desktop strip, phone menu)**

"Castle", "Farm", "Mine", "Royal mine", "Village", "Forest", "Plains (blank)", "Bridge", "River", "Throne", "Fortified", "Bounty", "Ping", "Foreign lord's land", "Lord attacks here".

**Tile card (desktop under the map; phone peek). Example E8**

- Title: "E8 · Bridge · held by the foreign lord"
- "Defends at 2. Terrain and fortifying never help him."
- "His landing bridge: retake it and he leaves at once."
- "Claiming it is free and breaks no pact. +1 Prestige to whoever takes it."
- "Pinged last round: Rowan, Attack."
- "Your move: Support Rowan here."

---

## 4. Layouts

### 4.1 Desktop 1280×820

All coordinates are in px from the top-left of the frame.

```
y 0   ┌──────────────────────────────── top bar 56 ─────────────────────────────────┐
y 56  ├──────────────────────────────── banner 48 ──────────────────────────────────┤
y 104 │ pad 12                                                                     │
y 116 │ LEFT RAIL 272       │ BOARD COLUMN 560              │ RIGHT PANEL 384       │
      │ x16–288             │ x304–864                      │ x880–1264             │
y 804 │ pad 16                                                                     │
y 820 └────────────────────────────────────────────────────────────────────────────┘
```

**Top bar** y 0–56, `bar`, 1 px `line` bottom border. Everything centred on y 28.

| Item | Box | Spec |
|---|---|---|
| Round | x16–180 | "Round 13 of 24" 20/700 |
| Era segments | x196–568, each 120×32, gap 6 | 12/600; past: `raised` fill, `text-2`; current: ivory fill, `on-light` text; future: `panel` fill, 1 px `line`, `text-3` |
| Throne chip | x584–804, 220×40 | `raised`, radius 10; crown icon 20 at x596; 13/600 + 12 `text-2`; 14 px Spruce token inline after "Throne:" |
| Peace chip | x812–1048, 236×40 | Same style. At 0 fights it gets a 1 px `warn` border and a warn icon |
| Rules | x1056–1128, 72×40 | Secondary button, book icon + "Rules" 14/600 |
| Timer | x1144–1264, 120×40 | `raised` pill; 28 px ring (ivory arc on `line` track, depletes clockwise) + "9 s" 18/700. At 5 s and under the arc and number use `warn` |

**Banner** y 56–104, full width, `banner-lord`, 1 px `line` bottom. Left 8 px strip x0–8 in lord hatch. Pennant icon 24 at x24. Title 15/700 at x60, y 64–84. Body 13/400 `text-2` at x60, y 84–100, single line, ellipsis if long. Right: "Details" 14/600 with chevron, x1176–1264, 40 px tall target; the whole banner is clickable.

**Left rail** x16–288.

| Block | Box | Spec |
|---|---|---|
| Header | y116–136 | "Kings" 13/600 `text-2`; "History" 13/600 ivory link right-aligned, 40 px tall hit area |
| King cards ×4 | y140–638; each 272×120, gap 6 | `panel`, radius 12, 1 px `line`; your card has a 2 px ivory left edge. Padding 10/12. Row 1 y+10, 24 tall: token 22 (shape + letter) at x+12, name 15/600 at x+42, labelled badge slot right after the name (labelled only: pill 20 tall, 1 px ivory border, 12/600), Prestige right-aligned "Prestige" 12 `text-2` + value 15/700. Row 2 y+38: stats 13 `text-2`. Row 3 y+58: record 13; non-zero items in ivory with a link-broken icon in `warn`. Row 4 y+78, 24 tall: two stance pills (24 tall, `raised`, 1 px `line`, icon 14 + 12/600). Row 5 y+102: pact line 12 `text-2` with link icon 14 (empty if no pact; the space stays) |
| Feed header | y650–668 | "Last round (12)" 13/600 `text-2`; "Full log" link right |
| Feed | y672–804, scrolls | Lines 13/18, 8 px between lines. Each line: 16 px lead icon (seat token, pennant, card, bubble, crown) at x16, text at x40 to x288. Lines that involve you have a 2 px ivory left bar at x16 and the icon moves to x22 |

**Board column** x304–864.

| Block | Box | Spec |
|---|---|---|
| Column letters | y116–136, x324–864 | A to I, 12/600 `text-2`, centred per 60 px column |
| Row numbers | x304–324, y136–676 | 1 to 9, 12/600 `text-2`, centred per row |
| Board | x324–864, y136–676 | 9×60 pitch, 1 px gap on `bg`, outer radius 8 |
| Tile card | y688–756, 560×68 | `panel`, radius 10. Title 14/600 at y+10; up to 3 lines 12/16 `text-2`. Shows the hovered tile, else the selected target, else "Hover a tile to see what it is." |
| Map key | y764–804, 560×40 | One row of 15 items (glyph 16 + label 12 `text-2`), wraps to two 18 px lines if needed |

**Right panel** x880–1264.

| Block | Box | Spec |
|---|---|---|
| Your kingdom | y116–232 | `panel`, radius 12, 4 rows of 26 px with 4 px gaps at y120, 150, 180, 210. Each row: icon 20 at x892, label 13/600 at x920 (56 w), value 15/700 at x980 (64 w), note 12 `text-2` at x1052 to x1252 |
| Offers to you | y244–304 | `panel`, radius 12. Token 20 at x892; text 13/600 + 12 `text-2` at x920 to x1080; "Decline" x1088–1172 and "Accept" x1180–1264, each 84×40 secondary, same weight |
| Action header | y316–336 | "Action" 13/600 + right "One a round" 12 `text-3` |
| Action grid | y340–476 | 4×2 buttons, each 90×64, gap 8 (x880, 978, 1076, 1174; y340, 412). Button: `raised`, radius 10, 1 px `line`; icon 20 at top centre y+8; name 14/600 y+30; cost 12 `text-2` y+46. Selected: 2 px ivory border, fill #34302A, check 12 at top-right. Disabled: `panel` fill, 1 px dashed `line`, name and reason in `text-3`. Wave 1: 3×2 grid, buttons 122×64 |
| Target summary | y484–548 | 3 lines (13/600, 13, 12 `text-3`), x880–1264 |
| Signal | y560–668 | Header y560–580 (13/600 + right note 12 `text-3`); tabs y584–624, 5 × 72×40, gap 6, segmented, selected = ivory fill with `on-light` text; options y628–668: 4 chips 72×40 gap 6 (x880–1186) + tile field 72×40 at x1192 ("on E8", 13/600) |
| Chat | y680–740 | Label y680–696 12 `text-2`; input y700–740, 384×40, `bg` fill, 1 px `line`, radius 8, 14 px text, counter 12 `text-3` right inside |
| Lock bar | y752–804 | Summary x880–1116 (13/600 then 12 `text-3`); "Lock in" button x1124–1264, 140×48, ivory fill, `on-light` 15/700, lock icon 18 |

### 4.2 Phone 390×844 (state A: choosing)

Side margins 12. Content width 366.

| Block | Box | Spec |
|---|---|---|
| Status bar | y0–44 | System area, leave empty |
| Top bar | y44–92 | "Round 13 of 24" 17/700 at x12 y50; "Era 2 Contest · ends round 16" 12 `text-2` at y72. Log button x238–282, menu button x286–330 (44×44, `raised`, radius 10, icons 20). Timer x334–378: 44×44 ring + "9" 15/700 |
| Banner | y92–140 | x12–378, radius 10, `banner-lord`, 6 px hatch strip at left; pennant 20 at x26; line 1 14/700 at x54 y100; line 2 13 `text-2` at y120; chevron 20 at x350. Whole banner opens the event sheet |
| Resources | y144–192 | 4 cells 87×48 at x12, 105, 198, 291 (gap 6), `panel`, radius 10. Label 12/600 `text-2` at y+6; value 17/700 at y+22 ("5" + " / 12" in 13 `text-2`). Gold cell has a 14 px warn icon at top-right. Tap opens the resource sheet with the desktop notes |
| Kings | y196–256 | 4 chips 87×60, same x as resources, padding 6. Row 1 (y+6): token 16 + name 13/600. Row 2 (y+26): medal icon 12 + Prestige number 13/700 (accessible name "Prestige 11"), and right-aligned badges of 14 px, at most two, in this priority: link-broken with count in `warn` (record above 0), crown (Throne holder), link (pact with you). Row 3 (y+42): stance icon 12 + word 12, their stance toward you; your own chip says "You". Tap opens the king sheet: full record, both stances, pacts, 6-round history |
| Column letters | y260–274 | 12/600 `text-2` over each 40 px column |
| Row numbers | x9–23 | 12/600 `text-2` |
| Board | x23–383, y274–634 | 9×40 pitch |
| Inbox slot | y640–684 | x12–378, `panel`, radius 10. When an offer is pending: token 18 at x22; "Spruce offers a truce" 13/600 + "Rounds 13–15 · free to answer" 12 `text-2` at x46–218; "Decline" x226–298 and "Accept" x306–378, 72×44 each, same style. With no offer: list icon + the one most important last-round line + "Log" chevron |
| Action button | y690–738 | x12–378, 48 tall, `raised`, 2 px ivory border when an action is set. Icon 20 at x24; "Action · Free" 12 `text-2` at y696; "Support Rowan on E8" 15/600 at y712; chevron at x350 |
| Signal, Chat, Lock | y744–792 | Signal x12–152 (140×48): "Signal" 12 `text-2` / "Ping Attack · E8" 13/600. Chat x160–252 (92×48): bubble icon + "39/100" 12. Lock in x260–378 (118×48): ivory fill, `on-light` 15/700 |
| Spare and home indicator | y792–844 | Empty |

Tile tap opens a peek sheet (y644–844, 200 tall, so the whole board stays visible) with the tile card text (title 15/600, up to 3 lines 13) and, when an action is waiting for a target, a 48 px button "Support Rowan here" at y752–800.

### 4.3 Phone state B: action sheet open

Same frame as state A underneath, with a scrim `rgba(0,0,0,0.55)` over y0–844.

| Block | Box | Spec |
|---|---|---|
| Sheet | y332–844 | `panel`, top radius 16 |
| Handle | x177–213, y340–344 | `line` |
| Header | y352–392 | "Choose your action" 17/700 at x16; "One a round" 13 `text-2` below; close button 44×44 at x334 |
| Grid | y400–712 | 2 columns × 4 rows, each 177×72 (x12 and x201; y400, 480, 560, 640). Icon 20 at x+12 y+12; name 15/600 at x+40 y+12; cost 13 `text-2` at y+34; reason line 12 `text-3` at y+52 when disabled. Selected: 2 px ivory border + check |
| Contents | – | Claim "1–2 Grain"; Fortify "1 Gold"; Support "Free" (selected); Harvest "Free"; Raid "Free"; Court "3–8 Gold" disabled, reason "No neutral village next to your land"; Scheme "2–3 Gold"; Wait "Free" |
| Next step | y724–792 | "Next: pick whom to support, then a tile." 13 `text-2` at y724; button "Continue" 366×48 at y740, ivory |

After Continue: the sheet shows "Support whom?" with three 56 px rows ("Rowan · anywhere (your pact partner)", "Spruce · where you touch his land", "Yew · where you touch his land"). Choosing one closes the sheet. A 48 px hint bar replaces the inbox slot ("Tap a tile to support Rowan. Dots show where you can." + "Cancel"), and the legal tiles show dots.

The signal sheet follows the same pattern: tabs (5 × 66×44) at the top, options as 44 px chips, the rule line "One a round. A stance change counts as one." under the tabs, and "Done" at the bottom.

### 4.4 Labelled-condition variant

- Desktop: a badge pill ("Person" or "AI agent") right after each king's name, every card including yours. No layout change.
- Phone: each king chip grows to 76 px with a fixed 16 px badge row at the bottom (12/600, 1 px ivory border pill). To pay for it, the banner shrinks to 44 px, resources to 44 px and the spare to 10 px. Board and controls do not move.
- Blind: the badge element does not exist. Nothing is reserved for it, and no seat-level difference of any kind is drawn.

---

## 5. The state to depict

### 5.1 The moment

Round 13 of 24, Era 2 (Contest), 9 s left to choose. You are **Oak** (NW, castle B2).

- Round 11: Yew raided you during your truce. The engine voided the truce and Yew's record shows 1 oath broken.
- Round 12: the Foreign Incursion card was drawn. The foreign lord landed on bridge E8, took it from Rowan, then attacked Spruce's plain F8 at 3 against 1 and took it. You attacked the Throne and bounced off Spruce's fortification plus Yew's support (2 against 3). Rowan pinged Attack on E8 and asked in chat for help. Spruce offered you a truce.
- Round 13 now: the lord is in his 2nd of 3 rounds and has named D8 (Rowan) as his target. Rowan and you are in a non-aggression pact, so you can support Rowan anywhere. The draft: **Support Rowan on E8**. If Rowan claims E8, 2 + 1 = 3 beats the lord's 2, E8 is retaken and he leaves.
- Spruce sits on the Throne (fortified this round and last), crown count not yet running. Gold Veins on the four Royal Mines pay for the last time. No invasion this match (5 fights by round 12), so no scarcity.

### 5.2 Board

Terrain is P's map. Royal Mines are the M tiles at E4, D5, F5, E6.

```
TERRAIN          OWNERS (O Oak, Y Yew, S Spruce, R Rowan, L lord, . neutral, ~ river)
   A B C D E F G H I      A B C D E F G H I
1  W P F W ~ W M P W   1  O . O . ~ . Y . .
2  P K F P B P F K P   2  O O O O Y Y Y Y Y
3  M F P V ~ F P F F   3  O O O O ~ Y Y Y Y
4  W P F P M P V P W   4  . O O O Y Y Y Y Y
5  ~ B ~ M T M ~ B ~   5  ~ . ~ O S S ~ . ~
6  W P V P M P F P W   6  . R R R S S S S .
7  F F P F ~ V P F M   7  R R R R ~ S S S S
8  P K F P B P F K P   8  . R R R L L S S S
9  W P M W ~ W F P W   9  . . R . ~ . S S .
```

JavaScript-ready:

```js
const TERRAIN = ['WPFW~WMPW','PKFPBPFKP','MFPV~FPFF','WPFPMPVPW','~B~MTM~B~','WPVPMPFPW','FFPF~VPFM','PKFPBPFKP','WPMW~WFPW'];
const OWNERS  = ['O.O.~.Y..','OOOOYYYYY','OOOO~YYYY','.OOOYYYYY','~.~OSS~.~','.RRRSSSS.','RRRR~SSSS','.RRRLLSSS','..R.~.SS.'];
const ROYAL   = ['E4','D5','F5','E6'];
```

Checked by script: Oak 14, Yew 15, Spruce 15 (with the Throne), Rowan 11, lord 2, neutral 16, river 8. Every king's land is connected to his castle. Oak's income is 6 Grain and 4 Gold before the bounty; upkeep is 6.

**Overlays**

| Tile | Overlay |
|---|---|
| B2, H2, H8, B8 | Castle tokens with letters O, Y, S, R |
| E5 | Throne, Spruce. Wall badge: "Fortified until the end of round 13". Defends at 2 |
| E4, D5, F5, E6 | Bounty pill "+1" with coin: "Gold Vein: +1 Gold a round to the owner. Last pays at the end of round 13" |
| E8 | Lord land, pennant badge. "Landing bridge". Rowan's posted ping (purple diamond pin, Attack icon) at bottom-right; your unsent ping (hollow sky-blue circle pin, Attack icon) to its left. Selected target outline |
| F8 | Lord land, pennant badge |
| D8 | Lord's target: dashed ring + crosshair badge. Tile card: "The foreign lord attacks here at 3 this round. Defence now 1 (plains)." |
| Legal dots (Support Rowan) | B6, C6, D6, A7, B7, C7, D7, C8, D8, C9 (Rowan's tiles except the castle) and A6, A8, B5, B9, D9, E6, E8 (tiles Rowan can claim, except yours). E8 shows the selected outline instead of a dot |
| Territory borders | Drawn from OWNERS. E2 and E4 carry Yew's orange border on their west and south faces facing Oak; E5, F5, E6 carry Spruce's border |

### 5.3 HUD numbers

| Item | Value |
|---|---|
| Round / era / timer | Round 13 of 24 · Era 2 Contest · 9 s of 15 |
| Grain | 5 of 12 · income +6 · upkeep −6 |
| Gold | 4 of 8 · income +5 (castle 1, village D3 1, mine A3 1, Royal Mine D5 1, Gold Vein 1) · 1 lost over the cap if nothing is spent |
| Prestige | 7 · projected +9 at round 16 (land 14 → 7, village 1, pact kept 1) |
| Upkeep | 6 Grain (13 tiles not counting the castle, halved, rounded down) |
| Throne | Spruce, held at the ends of rounds 10, 11 and 12; fortified until the end of round 13; crown 0 of 3, counts from round 17 |
| Peace | No invasion; 5 fights by round 12 |
| Incursion | Round 2 of 3; lord holds E8, F8; attacks D8 at 3; leaves after round 14 or when E8 is retaken |
| Scarcity | Off. No chip; caps 12 and 8 |
| Offer | Spruce offers you a truce, rounds 13 to 15 |
| Public pacts | Oak and Rowan non-aggression until the end of round 16; Yew and Spruce truce until the end of round 14 |

### 5.4 The four kings

| King | Token | Castle | Prestige | Land | Grain | Gold | Record | Toward you | Your stance | Pacts and notes |
|---|---|---|---|---|---|---|---|---|---|---|
| Oak (you) | Sky circle O | B2 | 7 | 14 | 5 | 4 | clean | – | – | Non-aggression pact with Rowan until round 16 |
| Yew | Orange triangle Y | H2 | 7 | 15 | 9 | 3 | 1 oath broken | Hostile | Hostile | Truce with Spruce until round 14 |
| Spruce | Green square S | H8 | 11 | 15 | 4 | 2 | clean | Neutral | Neutral | Holds the Throne · Truce with Yew until round 14 |
| Rowan | Purple diamond R | B8 | 6 | 11 | 3 | 2 | clean | Ally | Ally | Non-aggression pact with you until round 16 |

### 5.5 Last-round feed (round 12), in resolution order

These are the canonical sentences. The agent's `LAST` section uses the same text.

1. (card) "Kingdom trouble: Foreign Incursion. A foreign lord landed on bridge E8 and took it from Rowan."
2. (Spruce) "Spruce offered you a truce. Answer this round." (you only)
3. (Rowan) "Rowan pinged Attack on E8."
4. (Oak) "You set your stance toward Yew to Hostile."
5. (Spruce) "Spruce fortified E5, the Throne."
6. (Yew) "Yew supported Spruce on E5."
7. (Oak) "You attacked E5, the Throne: 2 against 3. It held."
8. (pennant) "The foreign lord attacked F8 (Spruce): 3 against 1. He took it."
9. (Rowan) "Rowan harvested."
10. (crown) "Spruce held the Throne: +2 Prestige."
11. (bubble) "Rowan to everyone: \"E8 with me next round? I claim, you support.\""
12. (bubble) "Yew to everyone: \"The Throne stays where it is.\""
13. (Oak) "Your round end: +6 Grain, +5 Gold, upkeep −6 Grain."

On the phone, the inbox slot shows the offer (line 2), so the log button holds the rest.

### 5.6 Draft choices on screen

| Control | Value |
|---|---|
| Offer | Unanswered (both buttons idle) |
| Action | Support, selected; king Rowan; tile E8 |
| Target summary | As in the copy deck |
| Signal | Ping tab selected; "Attack" selected; tile "on E8" |
| Chat | "Rowan, I support you on E8 this round." (39 / 100) |
| Lock | Not locked. Line 2 of the lock bar shows the 0 s rule |

Phone state A shows the same draft. Phone state B shows the action sheet open over it, with Support selected and Court disabled.

### 5.7 The agent observation for the same moment

Proposed revision of S §10.1 so the agent sees exactly what the screen shows.

```
R13/24 ERA2 Contest | You=Oak (castle B2) | era ends R16 | 15s
EVENT Foreign Incursion round 2/3: lord holds E8 F8 | attacks D8 (Rowan) at 3 this round | leaves after R14 or when E8 is retaken | his tiles def 2, claims free, no pact break, +1 Prestige per tile
PEACE 5 fights by R12: no invasion
KING Prest Grain Gold Tiles Rep(oath/reneg/scheme) StanceToYou YourStance
Oak 7 5 4 14 0/0/0 - -
Yew 7 9 3 15 1/0/0 Hostile Hostile
Spruce 11 4 2 15 0/0/0 Neutral Neutral
Rowan 6 3 2 11 0/0/0 Ally Ally
OWNERS rows 1-9, cols A-I (O Oak, Y Yew, S Spruce, R Rowan, L lord, . none, ~ river)
O.O.~.Y..
OOOOYYYYY
OOOO~YYYY
.OOOYYYYY
~.~OSS~.~
.RRRSSSS.
RRRR~SSSS
.RRRLLSSS
..R.~.SS.
THRONE E5=Spruce held 3 | crown count starts R17 | FORT E5:Spruce to R13
BOUNTY Gold Vein +1 Gold/rd to R13: E4 D5 F5 E6
PINGS Rowan Attack E8
PACTS Oak-Rowan NonAggr to R16 | Yew-Spruce Truce to R14
OFFERS o41 Spruce>you Truce R13-R15
YOU income +6 Grain +5 Gold | upkeep 6 | caps 12/8
LAST (the 13 sentences of section 5.5)
LEGAL CLAIM B1 D1 A4 B5 (def 0) E2 E4 (def 1) E5 (def 2) D6* (def 1) | FORTIFY any own | SUPPORT Rowan: any tile; others: tiles next to your land | RAID Yew Spruce Rowan* | SCHEME SABOTAGE E2 E4 E5 D6* | WAYLAY Yew Spruce Rowan* | *=breaks pact
```

---

## 6. Build checklist

1. Replace `renderVals` data with `TERRAIN`, `OWNERS`, `ROYAL` and an overlay list keyed by tile name; derive territory borders by comparing each tile's owner with its four neighbours.
2. Never use a seat colour for UI state. Grep the build for #56B4E9, #E69F00, #009E73, #CC79A7 outside the token and tile code.
3. Every owned tile has fill, border and corner shape. Check by viewing the board in greyscale: ownership must still be readable.
4. No text below 12 px except the phone castle letter; no text below 4.5:1 (use the token table).
5. Accept and Decline share one style. No confirm dialog anywhere in the choose phase.
6. No element shows another king's lock, timing, fizzle or waylay status.
7. Blind build has no badge element in the DOM; labelled build puts it in the fixed slot.
8. Chat field is empty by default and has no quick chips.
9. The tile accessible names, the feed sentences and the agent observation are generated from one state object, as P requires.
10. Update `canvas.json` board titles to "Desktop: round 13, Foreign Incursion" and "Phone: round 13", and add a third board "Phone: action sheet" (390×844) for state B.
