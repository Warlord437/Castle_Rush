#!/usr/bin/env python3
"""Frontier Outpost icon set: source of truth. Generates SVGs, sprite, JSON, preview and a canvas artboard."""
import json, pathlib, html

OUT = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'icons'

# name: (category, label, path, filled)
ICONS = {
  # Terrain glyphs (drawn on tiles in the text colour)
  'castle':        ('terrain', 'Castle', 'M5 21V8h2.5v2H10V8h4v2h2.5V8H19v13Z M10 21v-4a2 2 0 0 1 4 0v4', False),
  'farm':          ('terrain', 'Farm', 'M4 19c4-2 12-2 16 0 M4 14c4-2 12-2 16 0 M12 12V5 M12 8c0-2 1.5-3 3.5-3 0 2-1.5 3-3.5 3z', False),
  'mine':          ('terrain', 'Mine', 'M3.5 10.5C6 4.5 18 4.5 20.5 10.5 M12 6v15', False),
  'royal-mine':    ('terrain', 'Royal Mine', 'M3.5 12C6 6 18 6 20.5 12 M12 7.5V22 M9 4.5l1.5-2.5 1.5 1.5 1.5-1.5 1.5 2.5z', False),
  'village':       ('terrain', 'Village', 'M3 20V12l4-3.5 4 3.5v8 M3 20h18 M13 20v-6l4-3.5 4 3.5v6', False),
  'forest':        ('terrain', 'Forest', 'M7 3L3 12h8z M7 12v8 M16 6l-4 8h8z M16 14v6', False),
  'plains':        ('terrain', 'Plains', 'M4 16h3 M10.5 16h3 M17 16h3 M7 11h3 M14 11h3', False),
  'bridge':        ('terrain', 'Bridge', 'M2 10h20 M2 16h20 M5 16v-2a7 7 0 0 1 14 0v2', False),
  'throne':        ('terrain', 'Throne', 'M7 21v-6h10v6 M7 15V6l2.5 2L12 4.5 14.5 8 17 6v9 M5 21h14', False),
  'river':         ('terrain', 'River', 'M2 9c3-2 5 2 8 0s5-2 8 0 4 1 4 1 M2 15c3-2 5 2 8 0s5-2 8 0 4 1 4 1', False),
  # Seats and the lord (filled shapes; colour comes from the seat token)
  'seat-oak':      ('seat', 'Oak (circle)', 'M12 3a9 9 0 1 0 0.01 0z', True),
  'seat-yew':      ('seat', 'Yew (triangle)', 'M12 3l10 18H2z', True),
  'seat-spruce':   ('seat', 'Spruce (square)', 'M3.5 3.5h17v17h-17z', True),
  'seat-rowan':    ('seat', 'Rowan (diamond)', 'M12 2l10 10-10 10L2 12z', True),
  'lord':          ('seat', 'Foreign lord (pennant)', 'M6 21V3 M6 4h12l-3 4 3 4H6', False),
  # Resources
  'grain':         ('resource', 'Grain', 'M12 21V7 M12 7c-2-1-3-3-3-5 M12 7c2-1 3-3 3-5 M12 12c-2-1-3-3-3-5 M12 12c2-1 3-3 3-5 M12 17c-2-1-3-3-3-5 M12 17c2-1 3-3 3-5', False),
  'gold':          ('resource', 'Gold', 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0 M7.5 12a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0', False),
  'prestige':      ('resource', 'Prestige', 'M6 15a6 6 0 1 0 12 0a6 6 0 1 0-12 0 M9 3l3 6 3-6 M12 13v4 M10 15h4', False),
  'upkeep':        ('resource', 'Upkeep', 'M3 11h18a9 9 0 0 1-18 0z M8 7c0-2 2-2 2-4 M14 7c0-2 2-2 2-4', False),
  # Actions
  'claim':         ('action', 'Claim', 'M4 14v6h16v-6 M12 3v12 M8 11l4 4 4-4', False),
  'fortify':       ('action', 'Fortify', 'M3 5h18v15H3z M3 10h18 M3 15h18 M8 10v5 M16 10v5 M12 5v5 M12 15v5', False),
  'support':       ('action', 'Support', 'M12 21V9 M7 14l5-5 5 5 M4 4h16', False),
  'harvest':       ('action', 'Harvest', 'M4 11h16l-2 9H6z M9 11L10.5 5 M15 11l-1.5-6 M12 11V3.5', False),
  'raid':          ('action', 'Raid', 'M6 8h12l-1 12H7z M9 8V6a3 3 0 0 1 6 0v2 M13 14h8 M18 11l3 3-3 3', False),
  'joint-claim':   ('action', 'Joint claim', 'M4 3l7 9 M20 3l-7 9 M12 12v9 M8.5 17.5L12 21l3.5-3.5', False),
  'court':         ('action', 'Court (sealed bid)', 'M3 6h18v12H3z M3 6l9 7 9-7 M12 16v.01', False),
  'scheme':        ('action', 'Scheme', 'M3 3l18 18 M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9 M6.6 7.6A17 17 0 0 0 2 12s3.5 6 10 6a9.6 9.6 0 0 0 4.4-1', False),
  'wait':          ('action', 'Wait', 'M7 3h10 M7 21h10 M8 3c0 5 8 5 8 9s-8 4-8 9 M16 3c0 5-8 5-8 9s8 4 8 9', False),
  # Signals
  'stance-ally':    ('signal', 'Stance: Ally', 'M4 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M12 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0', False),
  'stance-neutral': ('signal', 'Stance: Neutral', 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M8 12h8', False),
  'stance-hostile': ('signal', 'Stance: Hostile', 'M5 5l14 14 M19 5L5 19 M3 16l5 5 M16 21l5-5', False),
  'ping-attack':    ('signal', 'Ping: Attack', 'M12 2l3 5H9z M12 7v12 M8 19h8', False),
  'ping-defend':    ('signal', 'Ping: Defend', 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z', False),
  'ping-help':      ('signal', 'Ping: Help', 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M12 8v8 M8 12h8', False),
  'ping-watch':     ('signal', 'Ping: Watch', 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0', False),
  'gesture-thanks': ('signal', 'Gesture: Thanks', 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z', False),
  'gesture-sorry':  ('signal', 'Gesture: Sorry', 'M4 12a8 8 0 1 0 2.3-5.7 M4 4v4h4', False),
  'gesture-warn':   ('signal', 'Gesture: Warn', 'M12 3l10 18H2z M12 10v5 M12 18v.01', False),
  'gesture-praise': ('signal', 'Gesture: Praise', 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z', False),
  'pact':           ('signal', 'Pact offer', 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1', False),
  'deal':           ('signal', 'Deal offer', 'M4 8h15 M15 4l4 4-4 4 M20 16H5 M9 12l-4 4 4 4', False),
  # Status badges and public records
  'target':         ('status', 'Lord attacks here', 'M5 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0 M12 2v5 M12 17v5 M2 12h5 M17 12h5', False),
  'bounty':         ('status', 'Bounty', 'M3 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0 M11 8v8 M7 12h8 M20 4v4 M18 6h4', False),
  'crown':          ('status', 'Crown count', 'M4 18h16 M4 18L3 7l5 4 4-6 4 6 5-4-1 11', False),
  'peace':          ('status', 'Peace counter', 'M12 3a9 9 0 1 0 0.01 0 M12 3v18 M12 12l-6.4 6.4 M12 12l6.4 6.4', False),
  'oath-broken':    ('status', 'Oath broken', 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7 M4 4l2 2 M18 18l2 2', False),
  'reneged':        ('status', 'Reneged', 'M4 12h6 M14 12h3 M15 8l4 4-4 4 M10 7l3 10', False),
  'exposed':        ('status', 'Scheme exposed', 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 9v3 M12 15v.01', False),
  'cut-off':        ('status', 'Cut off', 'M3 12h4 M17 12h4 M10 12h.01 M14 12h.01 M8 6l8 12', False),
  'initiative':     ('status', 'Initiative token', 'M20 12a8 8 0 1 1-2.3-5.7 M20 4v4h-4 M12 9v3l2 2', False),
  'mercenary':      ('status', 'Mercenaries', 'M5 15a7 7 0 0 1 14 0v2H5z M12 8V4 M10 4h4 M8 17v4 M16 17v4', False),
  'flood':          ('status', 'Flooded', 'M2 8h20 M5 8v-1a7 7 0 0 1 14 0v1 M2 14c3-2 5 2 8 0s5-2 8 0 4 1 4 1 M2 19c3-2 5 2 8 0s5-2 8 0 4 1 4 1', False),
  'comet':          ('status', 'Comet Omen', 'M13 11a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M13.5 12.5L4 20 M12 9.5L5 14 M15 15l-5 6', False),
  # Trouble cards
  'card':           ('card', 'Trouble card', 'M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h3', False),
  'blessing':       ('card', 'Blessing', 'M12 8a4 4 0 1 0 0.01 0 M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4', False),
  'curse':          ('card', 'Curse', 'M7 16a5 5 0 0 1 .5-10 6 6 0 0 1 11 2 4 4 0 0 1-.5 8z M12 13l-2 4h4l-2 4', False),
  'kingdom-event':  ('card', 'Kingdom event', 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4z M10 21h4 M12 3v2', False),
  # Interface
  'timer':          ('ui', 'Timer', 'M5 13a7 7 0 1 0 14 0a7 7 0 1 0-14 0 M12 13V9 M10 2h4 M18 6l1.5-1.5', False),
  'rules':          ('ui', 'Rules', 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z M19 19v2H6', False),
  'log':            ('ui', 'Log', 'M8 6h12 M8 12h12 M8 18h12 M4 6h.01 M4 12h.01 M4 18h.01', False),
  'history':        ('ui', 'History', 'M3 12a9 9 0 1 0 2.6-6.4 M3 4v5h5 M12 8v4l3 2', False),
  'menu':           ('ui', 'Menu', 'M4 6h16 M4 12h16 M4 18h16', False),
  'lock':           ('ui', 'Lock in', 'M6 11h12v9H6z M8 11V8a4 4 0 0 1 8 0v3', False),
  'chat':           ('ui', 'Chat', 'M4 5h16v11H9l-5 4z', False),
  'close':          ('ui', 'Close', 'M6 6l12 12 M18 6L6 18', False),
  'chevron':        ('ui', 'Open', 'M9 6l6 6-6 6', False),
  'check':          ('ui', 'Selected', 'M5 12l5 5 9-10', False),
  'warning':        ('ui', 'Warning', 'M12 3l10 18H2z M12 10v5 M12 18v.01', False),
  'info':           ('ui', 'Info', 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M12 11v6 M12 7.5v.01', False),
}

CATS = [('terrain', 'Terrain'), ('seat', 'Seats and the lord'), ('resource', 'Resources'), ('action', 'Actions'),
        ('signal', 'Signals'), ('status', 'Status and records'), ('card', 'Trouble cards'), ('ui', 'Interface')]
SEAT_COLOURS = {'seat-oak': '#56B4E9', 'seat-yew': '#E69F00', 'seat-spruce': '#009E73', 'seat-rowan': '#CC79A7'}


def svg(name, size=24):
    cat, label, d, filled = ICONS[name]
    if filled:
        body = f'<path d="{d}" fill="currentColor" stroke="#14120F" stroke-width="1.5" stroke-linejoin="round"/>'
    else:
        body = f'<path d="{d}"/>'
    attrs = '' if filled else ' fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"'
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 24 24"{attrs} role="img" aria-label="{html.escape(label)}"><title>{html.escape(label)}</title>{body}</svg>\n'


def build():
    (OUT / 'svg').mkdir(parents=True, exist_ok=True)
    for n in ICONS:
        (OUT / 'svg' / f'{n}.svg').write_text(svg(n))
    syms = []
    for n, (cat, label, d, filled) in ICONS.items():
        if filled:
            syms.append(f'<symbol id="i-{n}" viewBox="0 0 24 24"><title>{label}</title><path d="{d}" fill="currentColor" stroke="#14120F" stroke-width="1.5" stroke-linejoin="round"/></symbol>')
        else:
            syms.append(f'<symbol id="i-{n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><title>{label}</title><path d="{d}"/></symbol>')
    (OUT / 'sprite.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n' + '\n'.join(syms) + '\n</svg>\n')
    (OUT / 'icons.json').write_text(json.dumps({n: {'category': c, 'label': l, 'path': d, 'filled': f} for n, (c, l, d, f) in ICONS.items()}, indent=1))
    # preview page
    rows = []
    for cat, title in CATS:
        cells = []
        for n, (c, label, d, f) in ICONS.items():
            if c != cat:
                continue
            col = SEAT_COLOURS.get(n, '#F4EEE3')
            s = lambda z: svg(n, z).replace('<svg ', f'<svg style="color:{col}" ', 1)
            cells.append(f'<figure><div class="row">{s(16)}{s(24)}{s(32)}</div><figcaption><b>{label}</b><code>{n}</code></figcaption></figure>')
        rows.append(f'<h2>{title}</h2><div class="grid">{"".join(cells)}</div>')
    (OUT / 'preview.html').write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Frontier Outpost icons</title>
<style>body{{margin:0;padding:32px;background:#14120F;color:#F4EEE3;font:14px Inter,Arial,sans-serif}}h1{{margin:0 0 8px}}h2{{margin:28px 0 12px;font-size:16px;color:#BDB3A4}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}}figure{{margin:0;padding:12px;background:#1E1B17;border:1px solid #3A342C;border-radius:10px}}
.row{{display:flex;gap:12px;align-items:flex-end;height:36px}}figcaption{{margin-top:8px;display:flex;flex-direction:column;gap:2px}}code{{color:#A39A8C;font-size:12px}}
.light{{background:#FAF9F5;color:#141413}}</style></head><body><h1>Frontier Outpost icon set</h1><p>{len(ICONS)} icons · 24 px grid · 1.75 px stroke · round caps and joins · currentColor. Shown at 16, 24 and 32 px.</p>{"".join(rows)}</body></html>
''')
    return len(ICONS)


if __name__ == '__main__':
    print(build())
