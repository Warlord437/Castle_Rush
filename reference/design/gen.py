#!/usr/bin/env python3
"""Generate the Kingdom game-screen artboards (Design canvas .dc.html files)."""
import json, pathlib

OUT = pathlib.Path(__file__).parent

# ---------- shared board logic (runs inside each artboard's DCLogic) ----------
BOARD_JS = r"""
  board(P, big) {
    const TERRAIN = ['WPFW~WMPW','PKFPBPFKP','MFPV~FPFF','WPFPMPVPW','~B~MTM~B~','WPVPMPFPW','FFPF~VPFM','PKFPBPFKP','WPMW~WFPW'];
    const OWNERS  = ['O.O.~.Y..','OOOOYYYYY','OOOO~YYYY','.OOOYYYYY','~.~OSS~.~','.RRRSSSS.','RRRR~SSSS','.RRRLLSSS','..R.~.SS.'];
    const ROYAL = ['E4','D5','F5','E6'];
    const LEGAL = ['B6','C6','D6','A7','B7','C7','D7','C8','D8','C9','A6','A8','B5','B9','D9','E6'];
    const COLS = 'ABCDEFGHI';
    const SEAT = {
      O: { name: 'Oak', c: '#56B4E9', tint: '#376076' },
      Y: { name: 'Yew', c: '#E69F00', tint: '#78560D' },
      S: { name: 'Spruce', c: '#009E73', tint: '#105640' },
      R: { name: 'Rowan', c: '#CC79A7', tint: '#6C4558' },
    };
    const SHAPE = {
      O: 'M12 3a9 9 0 1 0 0.01 0z',
      Y: 'M12 3l10 18H2z',
      S: 'M3 3h18v18H3z',
      R: 'M12 2l10 10-10 10L2 12z',
    };
    const G = {
      K: 'M5 21V8h2.5v2H10V8h4v2h2.5V8H19v13Z M10 21v-4a2 2 0 0 1 4 0v4',
      F: 'M4 19c4-2 12-2 16 0 M4 14c4-2 12-2 16 0 M12 12V5 M12 8c0-2 1.5-3 3.5-3 0 2-1.5 3-3.5 3z',
      M: 'M4 9c3-4 13-4 16 0 M12 5.5V21',
      RM: 'M4 11c3-4 13-4 16 0 M12 7.5V22 M9 4l1.5-2 1.5 1.5L13.5 2 15 4z',
      V: 'M3 20V12l4-3.5 4 3.5v8 M3 20h18 M13 20v-6l4-3.5 4 3.5v6',
      W: 'M7 3L3 12h8z M7 12v8 M16 6l-4 8h8z M16 14v6',
      P: '',
      B: 'M2 10h20 M2 16h20 M5 16v-2a7 7 0 0 1 14 0v2',
      T: 'M4 18h16 M4 18L3 7l5 4 4-6 4 6 5-4-1 11',
      '~': 'M2 9c3-2 5 2 8 0s5-2 8 0 4 1 4 1 M2 15c3-2 5 2 8 0s5-2 8 0 4 1 4 1',
    };
    const KIND = { K: 'castle', F: 'farm', M: 'mine', V: 'village', W: 'forest', P: 'plains', B: 'bridge', T: 'the Throne', '~': 'river' };
    const own = (x, y) => (x < 0 || y < 0 || x > 8 || y > 8) ? '#' : OWNERS[y][x];
    const bw = big ? 3 : 2;
    const tiles = [];
    const gs = big ? 28 : 20, go = (P - 1 - gs) / 2;
    for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
      const t = TERRAIN[y][x], o = OWNERS[y][x], name = COLS[x] + (y + 1);
      const royal = ROYAL.includes(name);
      const lord = o === 'L', seat = SEAT[o];
      const river = t === '~';
      const fill = river ? '#0F1A22' : lord ? 'repeating-linear-gradient(45deg, #121212 0px, #121212 6px, #D9D4CC 6px, #D9D4CC 8px)' : seat ? seat.tint : '#2A2722';
      const edge = lord ? '#D9D4CC' : seat ? seat.c : null;
      const sh = [];
      if (edge) {
        if (own(x - 1, y) !== o) sh.push(`inset ${bw}px 0 0 ${edge}`);
        if (own(x + 1, y) !== o) sh.push(`inset -${bw}px 0 0 ${edge}`);
        if (own(x, y - 1) !== o) sh.push(`inset 0 ${bw}px 0 ${edge}`);
        if (own(x, y + 1) !== o) sh.push(`inset 0 -${bw}px 0 ${edge}`);
      }
      const castle = t === 'K';
      const owner = lord ? 'the foreign lord' : seat ? seat.name : null;
      const kind = royal ? 'royal mine' : KIND[t];
      let label = `${name}, ${kind}${owner ? ', held by ' + owner : river ? '' : ', unowned'}`;
      if (name === 'E5') label += ', fortified, defends at 2';
      if (name === 'E8') label += ', his landing bridge, defends at 2, Rowan pinged Attack, your selected target';
      if (name === 'D8') label += ', the foreign lord attacks here this round';
      if (royal) label += ', Gold Vein plus 1 Gold';
      tiles.push({
        name, label,
        fill, shadow: sh.length ? sh.join(', ') : 'none',
        glyph: royal ? G.RM : G[t], plate: lord,
        token: !!seat && !castle, castle: castle && !!seat,
        tokD: seat ? SHAPE[o] : '', tokC: seat ? seat.c : 'none', letter: o,
        fort: name === 'E5', pennant: lord, target: name === 'D8', selected: name === 'E8',
        bounty: royal, dot: LEGAL.includes(name), pings: name === 'E8', gs, go,
      });
    }
    return { tiles, cols: COLS.split(''), rowsN: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
  }
"""

SVG_TILE_GLYPH = '<svg width="{{t.gs}}" height="{{t.gs}}" viewBox="0 0 24 24" fill="none" stroke="#F4EEE3" stroke-width="{SW}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="position: absolute; left: {{t.go}}px; top: {{t.go}}px"><path d="{{t.glyph}}"></path></svg>'


def tile_markup(big):
    P = 60 if big else 40
    sw = '1.75' if big else '2'
    tok = 14 if big else 10
    ctok = 22 if big else 14
    badge = 18 if big else 12
    bx = 37 if big else 25
    plate = 32 if big else 22
    plate_off = (P - 1 - plate) // 2
    dot = 6 if big else 5
    ring = 3 if big else 2
    pill = '<span style="position: absolute; left: 4px; top: 39px; height: 16px; padding: 0 5px; border-radius: 999px; background: #F4EEE3; color: #14120F; font-size: 12px; line-height: 16px; font-weight: 700; display: flex; align-items: center; gap: 2px"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#14120F" stroke-width="3" aria-hidden="true"><path d="M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0"></path></svg>+1</span>' if big else '<span style="position: absolute; left: 3px; top: 25px; width: 12px; height: 12px; border-radius: 50%; background: #F4EEE3; display: flex; align-items: center; justify-content: center"><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#14120F" stroke-width="4" aria-hidden="true"><path d="M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0"></path></svg></span>'
    pings = (
        '<span style="position: absolute; left: 39px; top: 39px; width: 16px; height: 16px; border-radius: 50%; background: #CC79A7; border: 1.5px solid #14120F; box-sizing: border-box; display: flex; align-items: center; justify-content: center"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#14120F" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 3v11 M7 9l5 5 5-5 M5 20h14"></path></svg></span>'
        '<span style="position: absolute; left: 21px; top: 39px; width: 16px; height: 16px; border-radius: 50%; border: 2px solid #56B4E9; box-sizing: border-box; background: #14120F; display: flex; align-items: center; justify-content: center"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#56B4E9" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 3v11 M7 9l5 5 5-5 M5 20h14"></path></svg></span>'
    ) if big else (
        '<span style="position: absolute; left: 25px; top: 25px; width: 12px; height: 12px; border-radius: 50%; background: #CC79A7; border: 1.5px solid #14120F; box-sizing: border-box"></span>'
        '<span style="position: absolute; left: 12px; top: 25px; width: 12px; height: 12px; border-radius: 50%; border: 2px solid #56B4E9; box-sizing: border-box; background: #14120F"></span>'
    )
    return f'''<sc-for list="{{{{b.tiles}}}}" as="t" hint-placeholder-count="81">
<button aria-label="{{{{t.label}}}}" style="position: relative; width: {P-1}px; height: {P-1}px; padding: 0; margin: 0; border: 0; border-radius: 2px; background: {{{{t.fill}}}}; box-shadow: {{{{t.shadow}}}}; cursor: pointer; overflow: hidden">
<sc-if value="{{{{t.plate}}}}" hint-placeholder-val="{{{{false}}}}"><span style="position: absolute; left: {plate_off}px; top: {plate_off}px; width: {plate}px; height: {plate}px; border-radius: 6px; background: #121212"></span></sc-if>
{SVG_TILE_GLYPH.replace('{SW}', sw)}
<sc-if value="{{{{t.token}}}}" hint-placeholder-val="{{{{false}}}}"><svg width="{tok}" height="{tok}" viewBox="0 0 24 24" aria-hidden="true" style="position: absolute; left: 3px; top: 3px"><path d="{{{{t.tokD}}}}" fill="{{{{t.tokC}}}}" stroke="#14120F" stroke-width="2.5" stroke-linejoin="round"></path></svg></sc-if>
<sc-if value="{{{{t.castle}}}}" hint-placeholder-val="{{{{false}}}}"><span style="position: absolute; left: 2px; top: 2px; width: {ctok}px; height: {ctok}px"><svg width="{ctok}" height="{ctok}" viewBox="0 0 24 24" aria-hidden="true" style="position: absolute; left: 0; top: 0"><path d="{{{{t.tokD}}}}" fill="{{{{t.tokC}}}}" stroke="#14120F" stroke-width="2" stroke-linejoin="round"></path></svg><span style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: {12 if big else 10}px; font-weight: 800; color: #14120F; padding-top: 2px">{{{{t.letter}}}}</span></span></sc-if>
<sc-if value="{{{{t.fort}}}}" hint-placeholder-val="{{{{false}}}}"><span style="position: absolute; left: {bx}px; top: 3px; width: {badge}px; height: {badge}px; border-radius: 4px; background: #F4EEE3; display: flex; align-items: center; justify-content: center"><svg width="{badge-4}" height="{badge-4}" viewBox="0 0 24 24" fill="none" stroke="#14120F" stroke-width="2.5" aria-hidden="true"><path d="M3 5h18v15H3z M3 10h18 M3 15h18 M8 10v5 M16 10v5 M12 5v5 M12 15v5"></path></svg></span></sc-if>
<sc-if value="{{{{t.pennant}}}}" hint-placeholder-val="{{{{false}}}}"><span style="position: absolute; left: {bx}px; top: 3px; width: {badge}px; height: {badge}px; border-radius: 4px; background: #F4EEE3; display: flex; align-items: center; justify-content: center"><svg width="{badge-4}" height="{badge-4}" viewBox="0 0 24 24" fill="none" stroke="#14120F" stroke-width="2.5" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V3 M6 4h12l-3 4 3 4H6"></path></svg></span></sc-if>
<sc-if value="{{{{t.target}}}}" hint-placeholder-val="{{{{false}}}}"><span style="position: absolute; inset: {ring}px; border: {ring}px dashed #F4EEE3; border-radius: 3px"></span><span style="position: absolute; left: {bx}px; top: 3px; width: {badge}px; height: {badge}px; border-radius: 50%; background: #F4EEE3; display: flex; align-items: center; justify-content: center"><svg width="{badge-4}" height="{badge-4}" viewBox="0 0 24 24" fill="none" stroke="#14120F" stroke-width="2.5" aria-hidden="true"><path d="M5 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0 M12 2v5 M12 17v5 M2 12h5 M17 12h5"></path></svg></span></sc-if>
<sc-if value="{{{{t.selected}}}}" hint-placeholder-val="{{{{false}}}}"><span style="position: absolute; inset: 0; border: {ring}px solid #F4EEE3; box-shadow: inset 0 0 0 1px #14120F; border-radius: 2px"></span></sc-if>
<sc-if value="{{{{t.bounty}}}}" hint-placeholder-val="{{{{false}}}}">{pill}</sc-if>
<sc-if value="{{{{t.dot}}}}" hint-placeholder-val="{{{{false}}}}"><span style="position: absolute; left: {(P-1)//2 - dot//2}px; top: 3px; width: {dot}px; height: {dot}px; border-radius: 50%; background: #F4EEE3; box-shadow: 0 0 0 1px #14120F"></span></sc-if>
<sc-if value="{{{{t.pings}}}}" hint-placeholder-val="{{{{false}}}}">{pings}</sc-if>
</button>
</sc-for>'''


def icon(d, size=20, color='currentColor', sw=1.75):
    return f'<svg width="{size}" height="{size}" style="flex: none" viewBox="0 0 24 24" fill="none" stroke="{color}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{d}"></path></svg>'


I = {
    'crown': 'M4 18h16 M4 18L3 7l5 4 4-6 4 6 5-4-1 11',
    'peace': 'M12 3a9 9 0 1 0 0.01 0 M12 3v18 M12 12l-6.4 6.4 M12 12l6.4 6.4',
    'book': 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z M19 19v2H6',
    'pennant': 'M6 21V3 M6 4h12l-3 4 3 4H6',
    'chev': 'M9 6l6 6-6 6',
    'wheat': 'M12 21V7 M12 7c-2-1-3-3-3-5 M12 7c2-1 3-3 3-5 M12 12c-2-1-3-3-3-5 M12 12c2-1 3-3 3-5 M12 17c-2-1-3-3-3-5 M12 17c2-1 3-3 3-5',
    'coin': 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0 M7.5 12a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0',
    'medal': 'M6 14a6 6 0 1 0 12 0a6 6 0 1 0-12 0 M9 3l3 5 3-5',
    'bowl': 'M3 11h18a9 9 0 0 1-18 0z M8 7c0-2 2-2 2-4 M14 7c0-2 2-2 2-4',
    'warn': 'M12 3l10 18H2z M12 10v5 M12 18v.5',
    'claim': 'M12 3v11 M7 9l5 5 5-5 M5 20h14',
    'wall': 'M3 5h18v15H3z M3 10h18 M3 15h18 M8 10v5 M16 10v5 M12 5v5 M12 15v5',
    'lift': 'M12 20V8 M7 13l5-5 5 5 M5 4h14',
    'again': 'M20 12a8 8 0 1 1-2.3-5.7 M20 4v4h-4',
    'raid': 'M6 8h12l-1 12H7z M9 8V6a3 3 0 0 1 6 0v2 M14 14h7 M18 11l3 3-3 3',
    'court': 'M3 6h18v12H3z M3 6l9 7 9-7',
    'scheme': 'M3 3l18 18 M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9 M6.6 7.6A17 17 0 0 0 2 12s3.5 6 10 6a9.6 9.6 0 0 0 4.4-1',
    'wait': 'M7 3h10 M7 21h10 M8 3c0 5 8 5 8 9s-8 4-8 9 M16 3c0 5-8 5-8 9s8 4 8 9',
    'link': 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    'broken': 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7 M4 4l2 2 M18 18l2 2',
    'lock': 'M6 11h12v9H6z M8 11V8a4 4 0 0 1 8 0v3',
    'list': 'M8 6h12 M8 12h12 M8 18h12 M4 6h.5 M4 12h.5 M4 18h.5',
    'menu': 'M4 6h16 M4 12h16 M4 18h16',
    'bubble': 'M4 5h16v11H9l-5 4z',
    'rings': 'M5 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M11 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
    'dash': 'M5 12h14',
    'cross': 'M6 6l12 12 M18 6L6 18',
    'check': 'M5 12l5 5 9-10',
    'close': 'M6 6l12 12 M18 6L6 18',
    'card': 'M6 3h12v18H6z M9 8h6 M9 12h6',
    'shield': 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z',
    'plus': 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M12 8v8 M8 12h8',
    'eye': 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
}

SEATS = {
    'O': ('Oak', '#56B4E9', 'M12 3a9 9 0 1 0 0.01 0z'),
    'Y': ('Yew', '#E69F00', 'M12 3l10 18H2z'),
    'S': ('Spruce', '#009E73', 'M3 3h18v18H3z'),
    'R': ('Rowan', '#CC79A7', 'M12 2l10 10-10 10L2 12z'),
}


def token(k, size=22, letter=True, fs=12):
    n, c, d = SEATS[k]
    lt = f'<span style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: {fs}px; font-weight: 800; color: #14120F; padding-top: {2 if k == "Y" else 0}px">{k}</span>' if letter else ''
    return f'<span style="position: relative; width: {size}px; height: {size}px; flex: none; display: inline-block"><svg width="{size}" height="{size}" viewBox="0 0 24 24" aria-hidden="true" style="position: absolute; left: 0; top: 0"><path d="{d}" fill="{c}" stroke="#14120F" stroke-width="1.5" stroke-linejoin="round"></path></svg>{lt}</span>'


HEAD = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap">
<style>
body{{margin:0}}
a{{color:#F4EEE3}}a:hover{{color:#FFFFFF}}
button{{font-family: Inter, Arial, sans-serif}}
</style>
</helmet>
'''

FOOT = '''
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
{board}
  renderVals() {{
    return {{ b: this.board({P}, {big}) }};
  }}
}}
</script>
</body>
</html>
'''

FEED = [
    ('card', 'Kingdom trouble: Foreign Incursion. A foreign lord landed on bridge E8 and took it from Rowan.', False),
    ('S', 'Spruce offered you a truce. Answer this round.', True),
    ('R', 'Rowan pinged Attack on E8.', False),
    ('O', 'You set your stance toward Yew to Hostile.', True),
    ('S', 'Spruce fortified E5, the Throne.', False),
    ('Y', 'Yew supported Spruce on E5.', False),
    ('O', 'You attacked E5, the Throne: 2 against 3. It held.', True),
    ('pennant', 'The foreign lord attacked F8 (Spruce): 3 against 1. He took it.', False),
    ('R', 'Rowan harvested.', False),
    ('crown', 'Spruce held the Throne: +2 Prestige.', False),
    ('bubble', 'Rowan to everyone: “E8 with me next round? I claim, you support.”', False),
    ('bubble', 'Yew to everyone: “The Throne stays where it is.”', False),
    ('O', 'Your round end: +6 Grain, +5 Gold, upkeep −6 Grain.', True),
]


def feed_lines(fs=13):
    out = []
    for k, text, mine in FEED:
        lead = token(k, 16, letter=False) if k in SEATS else f'<span style="color: #F4EEE3; flex: none; display: flex">{icon(I[k], 16)}</span>'
        bar = 'border-left: 2px solid #F4EEE3; padding-left: 6px;' if mine else 'padding-left: 8px;'
        out.append(f'<li style="display: flex; gap: 8px; align-items: flex-start; {bar} font-size: {fs}px; line-height: 18px; color: {"#F4EEE3" if mine else "#BDB3A4"}">{lead}<span>{text}</span></li>')
    return '\n'.join(out)


# ---------------------------------------------------------------- DESKTOP
def desktop():
    kings = [
        ('O', 'Oak (you)', 7, 'Land 14 · Grain 5 · Gold 4', 'Record: clean', None, None, 'Non-aggression pact with Rowan until round 16', True),
        ('Y', 'Yew', 7, 'Land 15 · Grain 9 · Gold 3', '1 oath broken', ('cross', 'To you: Hostile'), ('cross', 'Yours: Hostile'), 'Truce with Spruce until round 14', False),
        ('S', 'Spruce', 11, 'Land 15 · Grain 4 · Gold 2', 'Record: clean', ('dash', 'To you: Neutral'), ('dash', 'Yours: Neutral'), 'Holds the Throne · Truce with Yew until round 14', False),
        ('R', 'Rowan', 6, 'Land 11 · Grain 3 · Gold 2', 'Record: clean', ('rings', 'To you: Ally'), ('rings', 'Yours: Ally'), 'Non-aggression pact with you until round 16', False),
    ]
    cards = []
    for k, name, pr, stats, rec, s1, s2, pact, you in kings:
        recline = (f'<p style="margin: 0; font-size: 13px; color: #F4EEE3; display: flex; align-items: center; gap: 6px; height: 18px">{icon(I["broken"], 14, "#F0E442")}Record: {rec}</p>'
                   if rec != 'Record: clean' else f'<p style="margin: 0; font-size: 13px; color: #BDB3A4; height: 18px">{rec}</p>')
        if s1:
            pills = ''.join(f'<span style="height: 24px; padding: 0 8px; border-radius: 999px; background: #28241F; border: 1px solid #3A342C; box-sizing: border-box; display: flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: #F4EEE3; white-space: nowrap">{icon(I[s[0]], 14)}{s[1]}</span>' for s in (s1, s2))
        else:
            pills = '<span style="height: 24px; display: flex; align-items: center; font-size: 12px; color: #A39A8C">Stances are set toward each other king</span>'
        edge = 'box-shadow: inset 2px 0 0 #F4EEE3;' if you else ''
        cards.append(f'''<article style="height: 120px; box-sizing: border-box; background: #1E1B17; border: 1px solid #3A342C; border-radius: 12px; padding: 6px 12px; display: flex; flex-direction: column; gap: 2px; overflow: hidden; {edge}">
<div style="display: flex; align-items: center; gap: 8px; height: 24px">{token(k)}<span style="font-size: 15px; font-weight: 600; color: #F4EEE3">{name}</span><span style="margin-left: auto; font-size: 12px; color: #BDB3A4">Prestige</span><span style="font-size: 15px; font-weight: 700; color: #F4EEE3; font-variant-numeric: tabular-nums">{pr}</span></div>
<p style="margin: 0; font-size: 13px; color: #BDB3A4; height: 18px">{stats}</p>
{recline}
<div style="display: flex; gap: 6px; height: 24px">{pills}</div>
<p style="margin: 0; font-size: 12px; color: #BDB3A4; display: flex; align-items: center; gap: 4px; height: 16px; white-space: nowrap; overflow: hidden">{icon(I["link"] if "pact" in pact or "Truce" in pact else I["crown"], 14)}{pact}</p>
</article>''')
    eras = [('Settle 1–8', 'past'), ('Contest 9–16', 'now'), ('Collapse 17–24', 'future')]
    era_html = ''.join(
        f'<span style="width: 104px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; box-sizing: border-box; '
        + ('background: #28241F; color: #BDB3A4' if s == 'past' else 'background: #F4EEE3; color: #14120F' if s == 'now' else 'background: #1E1B17; border: 1px solid #3A342C; color: #A39A8C')
        + f'">{t}</span>' for t, s in eras)
    res = [
        ('wheat', 'Grain', '5 of 12', '+6 income, −6 upkeep, at round end', False),
        ('coin', 'Gold', '4 of 8', '+5 income makes 9. Cap 8: 1 lost', True),
        ('medal', 'Prestige', '7', '+9 at round 16 if nothing changes', False),
        ('bowl', 'Upkeep', '6 Grain', 'Half your land. If short, lose 1 tile', False),
    ]
    res_html = ''.join(f'''<div style="height: 26px; display: flex; align-items: center; gap: 8px"><span style="color: #F4EEE3; display: flex; width: 20px">{icon(I[ic], 20)}</span><span style="width: 56px; font-size: 13px; font-weight: 600; color: #F4EEE3">{lab}</span><span style="width: 64px; font-size: 15px; font-weight: 700; color: #F4EEE3; font-variant-numeric: tabular-nums">{val}</span><span style="flex: 1; font-size: 12px; color: #BDB3A4; display: flex; align-items: center; gap: 4px; white-space: nowrap">{icon(I["warn"], 14, "#F0E442") if w else ""}{note}</span></div>''' for ic, lab, val, note, w in res)
    acts = [('claim', 'Claim', '1–2 Grain', 'on'), ('wall', 'Fortify', '1 Gold', 'on'), ('lift', 'Support', 'Free', 'sel'), ('again', 'Harvest', 'Free', 'on'),
            ('raid', 'Raid', 'Free', 'on'), ('court', 'Court', 'No village', 'off'), ('scheme', 'Scheme', '2–3 Gold', 'on'), ('wait', 'Wait', 'Free', 'on')]
    act_html = []
    for ic, n, c, s in acts:
        if s == 'sel':
            st = 'background: #34302A; border: 2px solid #F4EEE3; color: #F4EEE3'
        elif s == 'off':
            st = 'background: #1E1B17; border: 1px dashed #3A342C; color: #A39A8C'
        else:
            st = 'background: #28241F; border: 1px solid #3A342C; color: #F4EEE3'
        chk = f'<span style="position: absolute; right: 6px; top: 6px; display: flex">{icon(I["check"], 12, "#F4EEE3", 2.5)}</span>' if s == 'sel' else ''
        dis = ' disabled aria-disabled="true"' if s == 'off' else ''
        pressed = ' aria-pressed="true"' if s == 'sel' else ''
        act_html.append(f'<button{dis}{pressed} style="position: relative; width: 90px; height: 64px; border-radius: 10px; box-sizing: border-box; {st}; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding-top: 6px; gap: 2px; cursor: pointer">{chk}{icon(I[ic], 20)}<span style="font-size: 14px; font-weight: 600">{n}</span><span style="font-size: 12px; color: {"#A39A8C" if s == "off" else "#BDB3A4"}">{c}</span></button>')
    tabs = ['Stance', 'Ping', 'Gesture', 'Pact', 'Deal']
    tab_html = ''.join(f'<button role="tab" aria-selected="{"true" if t == "Ping" else "false"}" style="width: 72px; height: 40px; border-radius: 8px; border: {"0" if t == "Ping" else "1px solid #3A342C"}; background: {"#F4EEE3" if t == "Ping" else "#28241F"}; color: {"#14120F" if t == "Ping" else "#F4EEE3"}; font-size: 13px; font-weight: 600; cursor: pointer">{t}</button>' for t in tabs)
    pings = [('claim', 'Attack', True), ('shield', 'Defend', False), ('plus', 'Help', False), ('eye', 'Watch', False)]
    ping_html = ''.join(f'<button aria-pressed="{"true" if on else "false"}" style="width: 72px; height: 40px; border-radius: 8px; box-sizing: border-box; border: {"2px solid #F4EEE3" if on else "1px solid #3A342C"}; background: {"#34302A" if on else "#28241F"}; color: #F4EEE3; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 4px; cursor: pointer">{icon(I[ic], 14)}{n}</button>' for ic, n, on in pings)
    key = [('K', 'Castle'), ('F', 'Farm'), ('M', 'Mine'), ('V', 'Village'), ('W', 'Forest'), ('B', 'Bridge'), ('T', 'Throne'), ('~', 'River')]
    G = {'K': 'M5 21V8h2.5v2H10V8h4v2h2.5V8H19v13Z M10 21v-4a2 2 0 0 1 4 0v4', 'F': 'M4 19c4-2 12-2 16 0 M4 14c4-2 12-2 16 0 M12 12V5 M12 8c0-2 1.5-3 3.5-3 0 2-1.5 3-3.5 3z',
         'M': 'M4 9c3-4 13-4 16 0 M12 5.5V21', 'V': 'M3 20V12l4-3.5 4 3.5v8 M3 20h18 M13 20v-6l4-3.5 4 3.5v6', 'W': 'M7 3L3 12h8z M7 12v8 M16 6l-4 8h8z M16 14v6',
         'B': 'M2 10h20 M2 16h20 M5 16v-2a7 7 0 0 1 14 0v2', 'T': I['crown'], '~': 'M2 9c3-2 5 2 8 0s5-2 8 0 4 1 4 1 M2 15c3-2 5 2 8 0s5-2 8 0 4 1 4 1'}
    key_html = ''.join(f'<span style="display: flex; align-items: center; gap: 4px; font-size: 12px; color: #BDB3A4">{icon(G[k], 16, "#F4EEE3")}{n}</span>' for k, n in key)
    key_html += '<span style="display: flex; align-items: center; gap: 4px; font-size: 12px; color: #BDB3A4"><span style="width: 14px; height: 14px; border-radius: 2px; background: repeating-linear-gradient(45deg, #121212 0px, #121212 3px, #D9D4CC 3px, #D9D4CC 4px)"></span>Foreign lord</span>'
    key_html += f'<span style="display: flex; align-items: center; gap: 4px; font-size: 12px; color: #BDB3A4">{icon("M5 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0 M12 2v5 M12 17v5 M2 12h5 M17 12h5", 16, "#F4EEE3")}Lord attacks here</span>'
    key_html += '<span style="font-size: 12px; color: #BDB3A4">Plains: blank</span>'

    body = f'''<div style="position: relative; width: 1280px; height: 820px; box-sizing: border-box; background: #14120F; color: #F4EEE3; font-family: Inter, Arial, sans-serif; font-variant-numeric: tabular-nums; overflow: hidden">
<header style="position: absolute; left: 0; top: 0; width: 1280px; height: 56px; box-sizing: border-box; background: #1A1814; border-bottom: 1px solid #3A342C; display: flex; align-items: center; padding: 0 16px; gap: 16px">
<h1 style="margin: 0; width: 164px; font-size: 20px; font-weight: 700; flex: none">Round 13 of 24</h1>
<div style="display: flex; gap: 6px; flex: none" aria-label="Era 2 of 3, Contest">{era_html}</div>
<div style="width: 220px; height: 40px; box-sizing: border-box; padding: 0 10px; border-radius: 10px; background: #28241F; display: flex; align-items: center; gap: 8px; flex: none">{icon(I["crown"], 20)}<span style="display: flex; flex-direction: column"><span style="font-size: 13px; font-weight: 600; display: flex; align-items: center; gap: 4px">Throne: Spruce {token("S", 14, False)}</span><span style="font-size: 12px; color: #BDB3A4">Crown 0 of 3 · from round 17</span></span></div>
<div style="width: 236px; height: 40px; box-sizing: border-box; padding: 0 10px; border-radius: 10px; background: #28241F; display: flex; align-items: center; gap: 8px; flex: none">{icon(I["peace"], 20)}<span style="display: flex; flex-direction: column"><span style="font-size: 13px; font-weight: 600">No invasion this match</span><span style="font-size: 12px; color: #BDB3A4">5 fights by round 12</span></span></div>
<button style="width: 72px; height: 40px; border-radius: 10px; border: 1px solid #3A342C; background: #28241F; color: #F4EEE3; font-size: 14px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 4px; flex: none; cursor: pointer">{icon(I["book"], 16)}Rules</button>
<div role="timer" aria-label="9 seconds left to choose" style="margin-left: auto; width: 120px; height: 40px; border-radius: 999px; background: #28241F; display: flex; align-items: center; justify-content: center; gap: 8px; flex: none"><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="11" fill="none" stroke="#3A342C" stroke-width="3"></circle><circle cx="14" cy="14" r="11" fill="none" stroke="#F4EEE3" stroke-width="3" stroke-dasharray="41.5 69.1" transform="rotate(-90 14 14)"></circle></svg><span style="font-size: 18px; font-weight: 700">9 s</span></div>
</header>
<section aria-label="Event" style="position: absolute; left: 0; top: 56px; width: 1280px; height: 48px; box-sizing: border-box; background: #232323; border-bottom: 1px solid #3A342C; display: flex; align-items: center">
<span style="width: 8px; height: 47px; background: repeating-linear-gradient(45deg, #121212 0px, #121212 6px, #D9D4CC 6px, #D9D4CC 8px)"></span>
<span style="margin-left: 16px; display: flex; color: #F4EEE3">{icon(I["pennant"], 24)}</span>
<span style="margin-left: 12px; display: flex; flex-direction: column; min-width: 0; flex: 1"><span style="font-size: 15px; font-weight: 700">Foreign Incursion · round 2 of 3</span><span style="font-size: 13px; color: #BDB3A4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">He holds E8 and F8 and attacks D8 (Rowan) at 3 this round. Retake bridge E8 and he leaves. His tiles defend at 2. Claiming them is free and breaks no pact.</span></span>
<button style="margin: 0 16px; height: 40px; padding: 0 8px; border: 0; background: transparent; color: #F4EEE3; font-size: 14px; font-weight: 600; display: flex; align-items: center; gap: 4px; cursor: pointer">Details{icon(I["chev"], 16)}</button>
</section>
<aside style="position: absolute; left: 16px; top: 116px; width: 272px; height: 688px; display: flex; flex-direction: column">
<div style="height: 20px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px"><h2 style="margin: 0; font-size: 13px; font-weight: 600; color: #BDB3A4">Kings</h2><a href="#history" style="font-size: 13px; font-weight: 600">History</a></div>
<div style="display: flex; flex-direction: column; gap: 6px">{"".join(cards)}</div>
<div style="height: 18px; margin-top: 12px; display: flex; justify-content: space-between; align-items: center"><h2 style="margin: 0; font-size: 13px; font-weight: 600; color: #BDB3A4">Last round (12)</h2><a href="#log" style="font-size: 13px; font-weight: 600">Full log</a></div>
<ul style="list-style: none; margin: 4px 0 0; padding: 0; flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 8px">
{feed_lines()}
</ul>
</aside>
<main style="position: absolute; left: 304px; top: 116px; width: 560px; height: 688px">
<div aria-hidden="true" style="position: absolute; left: 20px; top: 0; width: 540px; height: 20px; display: grid; grid-template-columns: repeat(9, 60px); font-size: 12px; font-weight: 600; color: #BDB3A4; text-align: center; line-height: 20px"><sc-for list="{{{{b.cols}}}}" as="c" hint-placeholder-count="9"><span>{{{{c}}}}</span></sc-for></div>
<div aria-hidden="true" style="position: absolute; left: 0; top: 20px; width: 20px; height: 540px; display: grid; grid-template-rows: repeat(9, 60px); font-size: 12px; font-weight: 600; color: #BDB3A4; text-align: center; align-items: center"><sc-for list="{{{{b.rowsN}}}}" as="r" hint-placeholder-count="9"><span>{{{{r}}}}</span></sc-for></div>
<div role="grid" aria-label="Kingdom map, 9 by 9" style="position: absolute; left: 20px; top: 20px; width: 540px; height: 540px; box-sizing: border-box; padding: 0; display: grid; grid-template-columns: repeat(9, 59px); grid-template-rows: repeat(9, 59px); gap: 1px; background: #14120F; border-radius: 8px; overflow: hidden">
{tile_markup(True)}
</div>
<section aria-label="Tile E8" style="position: absolute; left: 0; top: 572px; width: 560px; height: 68px; box-sizing: border-box; background: #1E1B17; border-radius: 10px; padding: 8px 12px">
<h3 style="margin: 0; font-size: 14px; font-weight: 600">E8 · Bridge · held by the foreign lord</h3>
<p style="margin: 2px 0 0; font-size: 12px; line-height: 16px; color: #BDB3A4">Defends at 2. His landing bridge: retake it and he leaves at once.</p>
<p style="margin: 0; font-size: 12px; line-height: 16px; color: #BDB3A4">Free to claim, breaks no pact, +1 Prestige. Rowan pinged Attack here.</p>
</section>
<div aria-label="Map key" style="position: absolute; left: 0; top: 648px; width: 560px; height: 40px; display: flex; flex-wrap: wrap; align-content: center; column-gap: 12px; row-gap: 4px">{key_html}</div>
</main>
<section aria-label="Your turn" style="position: absolute; left: 880px; top: 116px; width: 384px; height: 688px; display: flex; flex-direction: column; gap: 12px">
<div style="background: #1E1B17; border-radius: 12px; padding: 4px 12px; display: flex; flex-direction: column; gap: 4px" aria-label="Your kingdom">{res_html}</div>
<div style="height: 60px; box-sizing: border-box; background: #1E1B17; border-radius: 12px; padding: 0 0 0 12px; display: flex; align-items: center; gap: 8px">{token("S", 20, False)}<span style="display: flex; flex-direction: column; flex: 1; min-width: 0"><span style="font-size: 13px; font-weight: 600; white-space: nowrap">Spruce offers you a truce</span><span style="font-size: 12px; color: #BDB3A4; white-space: nowrap">Rounds 13–15 · free to answer</span></span><button style="width: 76px; height: 40px; border-radius: 10px; border: 1px solid #3A342C; background: #28241F; color: #F4EEE3; font-size: 14px; font-weight: 600; cursor: pointer">Decline</button><button style="width: 76px; height: 40px; border-radius: 10px; border: 1px solid #3A342C; background: #28241F; color: #F4EEE3; font-size: 14px; font-weight: 600; cursor: pointer">Accept</button></div>
<div style="display: flex; flex-direction: column; gap: 4px"><div style="display: flex; justify-content: space-between; align-items: baseline"><h2 style="margin: 0; font-size: 13px; font-weight: 600">Action</h2><span style="font-size: 12px; color: #A39A8C">One a round</span></div>
<div style="display: grid; grid-template-columns: repeat(4, 90px); gap: 8px">{"".join(act_html)}</div></div>
<div style="display: flex; flex-direction: column; gap: 2px"><p style="margin: 0; font-size: 13px; font-weight: 600">Support Rowan on E8 · Free</p><p style="margin: 0; font-size: 13px; color: #F4EEE3">If Rowan claims E8: 2 + your 1 = 3 against the lord’s 2. Enough to take it.</p><p style="margin: 0; font-size: 12px; color: #A39A8C">E8 is his landing bridge. Taking it sends him away.</p></div>
<div style="display: flex; flex-direction: column; gap: 4px"><div style="display: flex; justify-content: space-between; align-items: baseline"><h2 style="margin: 0; font-size: 13px; font-weight: 600">Signal</h2><span style="font-size: 12px; color: #A39A8C">Optional · one a round · a stance change counts as one</span></div>
<div role="tablist" style="display: flex; gap: 6px">{tab_html}</div>
<div style="display: flex; gap: 6px">{ping_html}<button style="width: 72px; height: 40px; border-radius: 8px; border: 1px solid #F4EEE3; background: #14120F; color: #F4EEE3; font-size: 13px; font-weight: 600; cursor: pointer">on E8</button></div></div>
<div style="display: flex; flex-direction: column; gap: 4px"><label for="chat-d" style="font-size: 12px; color: #BDB3A4">Chat · optional · everyone sees it at the reveal</label><div style="position: relative"><input id="chat-d" maxlength="100" value="Rowan, I support you on E8 this round." style="width: 384px; height: 40px; box-sizing: border-box; border-radius: 8px; border: 1px solid #3A342C; background: #14120F; color: #F4EEE3; padding: 0 64px 0 12px; font: 14px Inter, Arial, sans-serif"><span style="position: absolute; right: 12px; top: 12px; font-size: 12px; color: #A39A8C">39 / 100</span></div></div>
<div style="margin-top: auto; height: 52px; display: flex; align-items: center; gap: 8px"><span style="flex: 1; display: flex; flex-direction: column"><span style="font-size: 13px; font-weight: 600; white-space: nowrap">Support Rowan on E8 · Ping E8</span><span style="font-size: 12px; color: #A39A8C; white-space: nowrap">Not locked in: you Wait at 0 s</span></span><button style="width: 140px; height: 48px; border-radius: 10px; border: 0; background: #F4EEE3; color: #14120F; font-size: 15px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer">{icon(I["lock"], 18, "#14120F", 2)}Lock in</button></div>
</section>
</div>'''
    return HEAD.format(title='Kingdom round 13, desktop') + body + FOOT.format(w=1280, h=820, board=BOARD_JS, P=60, big='true')


# ---------------------------------------------------------------- PHONE
def phone_body(sheet=False):
    cells = [('Grain', '5', ' / 12', False), ('Gold', '4', ' / 8', True), ('Prestige', '7', '', False), ('Upkeep', '6', ' Grain', False)]
    res = ''.join(f'<button style="position: relative; width: 87px; height: 48px; box-sizing: border-box; border: 0; border-radius: 10px; background: #1E1B17; color: #F4EEE3; padding: 4px 8px; text-align: left; display: flex; flex-direction: column; justify-content: center; cursor: pointer"><span style="font-size: 12px; font-weight: 600; color: #BDB3A4">{l}</span><span style="font-size: 17px; font-weight: 700">{v}<span style="font-size: 13px; font-weight: 400; color: #BDB3A4">{s}</span></span>{"<span style=\"position: absolute; right: 6px; top: 6px; display: flex\">" + icon(I["warn"], 14, "#F0E442") + "</span>" if w else ""}</button>' for l, v, s, w in cells)
    kings = [('O', 'Oak', '7', [], 'You', None), ('Y', 'Yew', '7', ['broken1'], 'Hostile', 'cross'), ('S', 'Spruce', '11', ['crown'], 'Neutral', 'dash'), ('R', 'Rowan', '6', ['link'], 'Ally', 'rings')]
    kh = []
    for k, n, p, badges, st, sic in kings:
        bh = ''
        for b in badges:
            if b == 'broken1':
                bh += f'<span style="display: flex; align-items: center; gap: 1px; font-size: 12px; font-weight: 700; color: #F0E442">{icon(I["broken"], 14, "#F0E442")}1</span>'
            else:
                bh += f'<span style="display: flex">{icon(I[b], 14, "#F4EEE3")}</span>'
        stance = f'<span style="display: flex; align-items: center; gap: 3px; font-size: 12px; color: #BDB3A4">{icon(I[sic], 12, "#BDB3A4") if sic else ""}{st}</span>'
        edge = 'box-shadow: inset 0 0 0 2px #F4EEE3;' if k == 'O' else ''
        kh.append(f'<button aria-label="{n}, Prestige {p}" style="width: 87px; height: 60px; box-sizing: border-box; border: 0; border-radius: 10px; background: #1E1B17; color: #F4EEE3; padding: 5px 6px; display: flex; flex-direction: column; gap: 2px; text-align: left; cursor: pointer; {edge}"><span style="display: flex; align-items: center; gap: 4px; font-size: 13px; font-weight: 600">{token(k, 16, False)}{n}</span><span style="display: flex; align-items: center; gap: 4px; font-size: 13px; font-weight: 700">{icon(I["medal"], 12, "#BDB3A4")}{p}<span style="margin-left: auto; display: flex; gap: 2px">{bh}</span></span>{stance}</button>')
    return f'''<div style="position: relative; width: 390px; height: 844px; box-sizing: border-box; background: #14120F; color: #F4EEE3; font-family: Inter, Arial, sans-serif; font-variant-numeric: tabular-nums; overflow: hidden">
<header style="position: absolute; left: 12px; top: 44px; width: 366px; height: 48px; display: flex; align-items: center; gap: 4px">
<div style="flex: 1; display: flex; flex-direction: column"><h1 style="margin: 0; font-size: 17px; font-weight: 700">Round 13 of 24</h1><span style="font-size: 12px; color: #BDB3A4">Era 2 Contest · ends round 16</span></div>
<button aria-label="Log" style="width: 44px; height: 44px; border-radius: 10px; border: 0; background: #28241F; color: #F4EEE3; display: flex; align-items: center; justify-content: center; cursor: pointer">{icon(I["list"], 20)}</button>
<button aria-label="Menu and rules" style="width: 44px; height: 44px; border-radius: 10px; border: 0; background: #28241F; color: #F4EEE3; display: flex; align-items: center; justify-content: center; cursor: pointer">{icon(I["menu"], 20)}</button>
<div role="timer" aria-label="9 seconds left" style="position: relative; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center"><svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" style="position: absolute; left: 0; top: 0"><circle cx="22" cy="22" r="19" fill="none" stroke="#3A342C" stroke-width="3"></circle><circle cx="22" cy="22" r="19" fill="none" stroke="#F4EEE3" stroke-width="3" stroke-dasharray="71.6 119.4" transform="rotate(-90 22 22)"></circle></svg><span style="font-size: 15px; font-weight: 700">9</span></div>
</header>
<button aria-label="Foreign Incursion details" style="position: absolute; left: 12px; top: 96px; width: 366px; height: 44px; box-sizing: border-box; border: 0; border-radius: 10px; background: #232323; color: #F4EEE3; padding: 0 8px 0 0; display: flex; align-items: center; gap: 8px; overflow: hidden; text-align: left; cursor: pointer">
<span style="width: 6px; height: 44px; flex: none; background: repeating-linear-gradient(45deg, #121212 0px, #121212 5px, #D9D4CC 5px, #D9D4CC 7px)"></span>{icon(I["pennant"], 20)}
<span style="flex: 1; display: flex; flex-direction: column; min-width: 0"><span style="font-size: 14px; font-weight: 700">Foreign Incursion · round 2 of 3</span><span style="font-size: 12px; color: #BDB3A4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">Lord attacks D8 (Rowan) at 3. Retake E8 to end it.</span></span>{icon(I["chev"], 20)}</button>
<div style="position: absolute; left: 12px; top: 144px; display: flex; gap: 6px">{res}</div>
<div style="position: absolute; left: 12px; top: 196px; display: flex; gap: 6px">{"".join(kh)}</div>
<div aria-hidden="true" style="position: absolute; left: 23px; top: 258px; width: 360px; height: 14px; display: grid; grid-template-columns: repeat(9, 40px); font-size: 12px; font-weight: 600; color: #BDB3A4; text-align: center; line-height: 14px"><sc-for list="{{{{b.cols}}}}" as="c" hint-placeholder-count="9"><span>{{{{c}}}}</span></sc-for></div>
<div aria-hidden="true" style="position: absolute; left: 7px; top: 274px; width: 14px; height: 360px; display: grid; grid-template-rows: repeat(9, 40px); font-size: 12px; font-weight: 600; color: #BDB3A4; text-align: center; align-items: center"><sc-for list="{{{{b.rowsN}}}}" as="r" hint-placeholder-count="9"><span>{{{{r}}}}</span></sc-for></div>
<div role="grid" aria-label="Kingdom map, 9 by 9" style="position: absolute; left: 23px; top: 274px; width: 360px; height: 360px; display: grid; grid-template-columns: repeat(9, 39px); grid-template-rows: repeat(9, 39px); gap: 1px; background: #14120F; border-radius: 6px; overflow: hidden">
{tile_markup(False)}
</div>
<div style="position: absolute; left: 12px; top: 640px; width: 366px; height: 44px; box-sizing: border-box; border-radius: 10px; background: #1E1B17; display: flex; align-items: center; gap: 6px; padding-left: 10px">{token("S", 18, False)}<span style="flex: 1; display: flex; flex-direction: column; min-width: 0"><span style="font-size: 13px; font-weight: 600; white-space: nowrap">Spruce offers a truce</span><span style="font-size: 12px; color: #BDB3A4; white-space: nowrap">Rounds 13–15 · free to answer</span></span><button style="width: 72px; height: 44px; border-radius: 10px; border: 1px solid #3A342C; background: #28241F; color: #F4EEE3; font-size: 14px; font-weight: 600; cursor: pointer">Decline</button><button style="width: 72px; height: 44px; border-radius: 10px; border: 1px solid #3A342C; background: #28241F; color: #F4EEE3; font-size: 14px; font-weight: 600; cursor: pointer">Accept</button></div>
<button style="position: absolute; left: 12px; top: 690px; width: 366px; height: 48px; box-sizing: border-box; border-radius: 10px; border: 2px solid #F4EEE3; background: #28241F; color: #F4EEE3; display: flex; align-items: center; gap: 10px; padding: 0 12px; text-align: left; cursor: pointer">{icon(I["lift"], 20)}<span style="flex: 1; display: flex; flex-direction: column"><span style="font-size: 12px; color: #BDB3A4">Action · Free</span><span style="font-size: 15px; font-weight: 600">Support Rowan on E8</span></span>{icon(I["chev"], 20)}</button>
<div style="position: absolute; left: 12px; top: 744px; width: 366px; height: 48px; display: flex; gap: 8px">
<button style="width: 140px; height: 48px; box-sizing: border-box; border-radius: 10px; border: 1px solid #3A342C; background: #28241F; color: #F4EEE3; padding: 0 10px; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; cursor: pointer"><span style="font-size: 12px; color: #BDB3A4">Signal</span><span style="font-size: 13px; font-weight: 600">Ping Attack · E8</span></button>
<button aria-label="Chat, 39 of 100 characters" style="width: 92px; height: 48px; border-radius: 10px; border: 1px solid #3A342C; background: #28241F; color: #F4EEE3; display: flex; align-items: center; justify-content: center; gap: 4px; font-size: 12px; cursor: pointer">{icon(I["bubble"], 18)}39/100</button>
<button style="width: 118px; height: 48px; border-radius: 10px; border: 0; background: #F4EEE3; color: #14120F; font-size: 15px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer">{icon(I["lock"], 18, "#14120F", 2)}Lock in</button>
</div>
{sheet_overlay() if sheet else ""}
</div>'''


def sheet_overlay():
    acts = [('claim', 'Claim', '1–2 Grain', None, False), ('wall', 'Fortify', '1 Gold', None, False), ('lift', 'Support', 'Free', None, True), ('again', 'Harvest', 'Free', None, False),
            ('raid', 'Raid', 'Free', None, False), ('court', 'Court', '3–8 Gold', 'No village next to your land', False), ('scheme', 'Scheme', '2–3 Gold', None, False), ('wait', 'Wait', 'Free', None, False)]
    cells = []
    for ic, n, c, why, sel in acts:
        if sel:
            st = 'background: #34302A; border: 2px solid #F4EEE3; color: #F4EEE3'
        elif why:
            st = 'background: #1E1B17; border: 1px dashed #3A342C; color: #A39A8C'
        else:
            st = 'background: #28241F; border: 1px solid #3A342C; color: #F4EEE3'
        chk = f'<span style="position: absolute; right: 10px; top: 10px; display: flex">{icon(I["check"], 16, "#F4EEE3", 2.5)}</span>' if sel else ''
        reason = f'<span style="font-size: 12px; color: #A39A8C; line-height: 14px">{why}</span>' if why else ''
        dis = ' disabled aria-disabled="true"' if why else ''
        pr = ' aria-pressed="true"' if sel else ''
        cells.append(f'<button{dis}{pr} style="position: relative; width: 177px; height: 72px; box-sizing: border-box; border-radius: 10px; {st}; padding: 10px 12px; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; cursor: pointer">{chk}<span style="display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 600">{icon(I[ic], 20)}{n}</span><span style="font-size: 13px; color: {"#A39A8C" if why else "#BDB3A4"}; padding-left: 28px">{c}</span>{reason}</button>')
    return f'''<div aria-hidden="true" style="position: absolute; left: 0; top: 0; width: 390px; height: 844px; background: rgba(0, 0, 0, 0.55)"></div>
<section role="dialog" aria-label="Choose your action" style="position: absolute; left: 0; top: 332px; width: 390px; height: 512px; box-sizing: border-box; background: #1E1B17; border-radius: 16px 16px 0 0; padding: 8px 12px 0">
<span style="display: block; width: 36px; height: 4px; border-radius: 2px; background: #3A342C; margin: 0 auto"></span>
<div style="display: flex; align-items: flex-start; margin-top: 10px; height: 44px"><div style="flex: 1; padding-left: 4px"><h2 style="margin: 0; font-size: 17px; font-weight: 700">Choose your action</h2><p style="margin: 0; font-size: 13px; color: #BDB3A4">One a round</p></div><button aria-label="Close" style="width: 44px; height: 44px; border-radius: 10px; border: 0; background: #28241F; color: #F4EEE3; display: flex; align-items: center; justify-content: center; cursor: pointer">{icon(I["close"], 20)}</button></div>
<div style="display: grid; grid-template-columns: 177px 177px; gap: 8px 12px; margin-top: 12px">{"".join(cells)}</div>
<p style="margin: 12px 0 0 4px; font-size: 13px; color: #BDB3A4">Next: pick whom to support, then a tile.</p>
<button style="margin-top: 8px; width: 366px; height: 48px; border-radius: 10px; border: 0; background: #F4EEE3; color: #14120F; font-size: 15px; font-weight: 700; cursor: pointer">Continue</button>
</section>'''


def phone(sheet=False):
    title = 'Kingdom round 13, phone' + (', action sheet' if sheet else '')
    return HEAD.format(title=title) + phone_body(sheet) + FOOT.format(w=390, h=844, board=BOARD_JS, P=40, big='false')


(OUT / 'Main.dc.html').write_text(desktop())
(OUT / 'Phone.dc.html').write_text(phone(False))
(OUT / 'PhoneActions.dc.html').write_text(phone(True))
print('ok')
