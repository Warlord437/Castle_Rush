# Icon system

69 icons in `assets/icons/`: one SVG per icon in `svg/`, all of them as `<symbol>`s in `sprite.svg`, the source data in `icons.json`, and a contact sheet in `preview.html`. The generator is `tools/icons_src.py`; edit icons there, never by hand in the output files.

## Why these icons look the way they do

The game is a research instrument, so the icons have three jobs beyond looking good.

1. **Neutral.** No faces, hands, robots, people or national symbols. Nothing may suggest that a seat is human or AI, or carry a cultural reading that changes trust.
2. **Readable at 16 px on a phone, in a 15 second turn.** Every icon is one closed idea with at most two or three strokes of detail. Silhouettes differ before details do.
3. **Never the only carrier of meaning.** Every icon ships with a text label, and seat identity is always colour plus shape plus letter. An icon alone never decides anything.

## Grid and drawing rules

| Rule | Value |
| --- | --- |
| Canvas | 24 × 24, live area 20 × 20 (2 px padding); tall forms may use 21 |
| Stroke | 1.75 px at 24 px, round caps, round joins, `currentColor` |
| Fill | None, except seat shapes, which are filled with the seat colour and outlined in `#14120F` |
| Sizes | 16 (feed, chips), 20 (buttons, HUD), 24 (default), 28 (map glyphs on desktop tiles), 20 (map glyphs on phone tiles) |
| Corners | Geometric; arcs only where the object is round |
| Colour | Icons take the text colour (`#F4EEE3` on dark). Seat colours are used only by seat shapes and tile tints, never by an icon, so UI state never reads as a seat |
| Animation | None in the icon itself. Steal and block animate in the board layer only, with a reduced-motion setting |

## Families

| Family | Icons | Note |
| --- | --- | --- |
| Terrain | castle, farm, mine, royal-mine, village, forest, plains, bridge, throne, river | Drawn on tiles. The Throne is a chair, the crown icon means the crown count, so the two never get confused |
| Seats and lord | seat-oak (circle), seat-yew (triangle), seat-spruce (square), seat-rowan (diamond), lord (pennant) | Shapes are randomised with colours and names per match. The lord's tiles also carry the black and ivory hatch |
| Resources | grain, gold, prestige, upkeep | Gold is hidden in the first study (no Gold) |
| Actions | claim, fortify, support, harvest, raid, joint-claim, court, scheme, wait | Court and Scheme appear only in later waves |
| Signals | stance-ally, stance-neutral, stance-hostile, ping-attack, ping-defend, ping-help, ping-watch, gesture-thanks, gesture-sorry, gesture-warn, gesture-praise, pact, deal | Same vocabulary in the agent JSON (`signal.type`, `signal.kind`) |
| Status | target, bounty, crown, peace, oath-broken, reneged, exposed, cut-off, initiative, mercenary, flood, comet | Tile badges sit in a fixed corner slot (see DESIGN_SPEC.md) |
| Cards | card, blessing, curse, kingdom-event | Card banner leads with the family icon, then the card name in text |
| Interface | timer, rules, log, history, menu, lock, chat, close, chevron, check, warning, info | Icon-only buttons always carry `aria-label` |

## Using them in the web client

```html
<!-- once per page -->
<div hidden>…contents of assets/icons/sprite.svg…</div>
<!-- anywhere -->
<svg class="i" width="20" height="20" aria-hidden="true"><use href="#i-fortify"/></svg>
```

Decorative icons next to a text label get `aria-hidden="true"`. An icon-only button gets `aria-label` with the label from `icons.json`.

## Checks before shipping an icon change

- Run `python3 tools/icons_src.py` and open `assets/icons/preview.html`: every icon must read at 16 px.
- Two icons in the same family must differ in silhouette, not only in a detail.
- No icon may use a seat colour.
- Update the map key and the rules card if a terrain or status icon changes.
