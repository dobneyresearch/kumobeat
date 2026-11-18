#!/usr/bin/env python3
"""Builds Kumobeat's logo: the mark (a cloud made of beat blocks, cool to hot like the timeline) and the wordmark in
Quicksand Bold (SIL Open Font License), turned into outlines so it looks the same everywhere. Writes SVGs and PNGs to
public/brand/. Usage: python3 tools/make-logo.py [path-to-Quicksand-variable.ttf]"""

import subprocess
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

OUT = Path(__file__).resolve().parent.parent / 'public' / 'brand'
FONT = Path(sys.argv[1] if len(sys.argv) > 1 else Path.home() / '.local/share/fonts/Quicksand-VariableFont_wght.ttf')

# The timeline's colours: cool (groove), warm (build), hot (drop).
COOL, WARM, HOT = '#4c6ef5', '#e64980', '#f76707'
INK, PAPER, NIGHT = '#1d1f24', '#f4f2ee', '#14161b'

# The mark: a cloud (kumo, in Japanese) sliced into beat blocks, cool to hot like the timeline. The cloud is drawn
# in a 120 × 84 box: three puffs over a flat base with rounded corners.
PUFFS = [(34, 50, 20), (60, 34, 26), (88, 46, 19)]
BASE_RECT = (12, 44, 96, 36, 18)  # x, y, width, height, corner radius
BAR, GAP = 9, 3.6
MARK_W, MARK_H = 120, 84
# The cloud's extent, to centre it.
CLOUD = (12, 8, 108, 80)  # left, top, right, bottom


def mark(x0=0.0, y0=0.0, scale=1.0, gradient_id='kb'):
    """The mark at (x0, y0), scaled from its 120 × 84 box. Returns (defs, body, width, height)."""
    left, top, right, bottom = CLOUD
    t = f'translate({x0 - left * scale:.2f} {y0 - top * scale:.2f}) scale({scale})'
    clip = ''.join(f'<circle cx="{cx}" cy="{cy}" r="{r}"/>' for cx, cy, r in PUFFS)
    x, y, w, h, r = BASE_RECT
    clip += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}"/>'
    bars = []
    bx = left
    while bx < right:
        bars.append(f'<rect x="{bx:.2f}" y="{top}" width="{BAR}" height="{bottom - top}"/>')
        bx += BAR + GAP
    defs = (f'<linearGradient id="{gradient_id}" gradientUnits="userSpaceOnUse" x1="{left}" y1="0" x2="{right}" y2="0">'
            f'<stop offset="0" stop-color="{COOL}"/><stop offset="0.55" stop-color="{WARM}"/><stop offset="1" stop-color="{HOT}"/></linearGradient>'
            f'<clipPath id="{gradient_id}c">{clip}</clipPath>')
    body = f'<g transform="{t}"><g clip-path="url(#{gradient_id}c)" fill="url(#{gradient_id})">{"".join(bars)}</g></g>'
    return defs, body, (right - left) * scale, (bottom - top) * scale


def wordmark(text, size, x0, baseline, tracking=-0.01):
    font = TTFont(FONT)
    if 'fvar' in font:
        font = instantiateVariableFont(font, {'wght': 700})
    glyphs = font.getGlyphSet()
    cmap = font.getBestCmap()
    upem = font['head'].unitsPerEm
    s = size / upem
    x = x0
    paths = []
    for ch in text:
        name = cmap[ord(ch)]
        pen = SVGPathPen(glyphs)
        glyphs[name].draw(TransformPen(pen, (s, 0, 0, -s, x, baseline)))
        paths.append(pen.getCommands())
        x += glyphs[name].width * s + tracking * size
    return ' '.join(paths), x - x0


def svg(w, h, body, bg=None):
    rect = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" width="{w:.0f}" height="{h:.0f}">{rect}{body}</svg>\n'


def write(name, content):
    (OUT / name).write_text(content)
    return OUT / name


def png(src, dest, width):
    subprocess.run(['rsvg-convert', '-w', str(width), '-o', str(OUT / dest), str(src)], check=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # The mark alone (favicon), with a little room round it.
    defs, body, mw, mh = mark(x0=4, y0=4)
    m = write('kumobeat-mark.svg', svg(mw + 8, mh + 8, f'<defs>{defs}</defs>{body}'))
    # The mark centred on a rounded tile, for app icons.
    scale = 1.05
    defs, body, mw, mh = mark(scale=scale, gradient_id='kbt')
    defs, body, mw, mh = mark(x0=(160 - mw) / 2, y0=(160 - mh) / 2 + 2, scale=scale, gradient_id='kbt')
    tile = write('kumobeat-icon.svg', svg(160, 160, f'<defs>{defs}</defs><rect width="160" height="160" rx="36" fill="{PAPER}"/>{body}'))
    # The logo: mark and wordmark side by side, the word sitting on the cloud's base.
    for variant, ink in (('', INK), ('-dark', PAPER)):
        defs, body, mw, mh = mark(x0=2, y0=6, gradient_id='kbl')
        d, ww = wordmark('kumobeat', 62, 2 + mw + 14, 6 + mh - 2)
        write(f'kumobeat-logo{variant}.svg', svg(2 + mw + 14 + ww + 4, mh + 12, f'<defs>{defs}</defs>{body}<path d="{d}" fill="{ink}"/>'))
    # The share card (Open Graph, 1200 × 630): the logo centred on the night background, the line beneath.
    scale = 1.9
    size = 120
    _, ww = wordmark('kumobeat', size, 0, 0)
    mw = (CLOUD[2] - CLOUD[0]) * scale
    mh = (CLOUD[3] - CLOUD[1]) * scale
    total = mw + 28 + ww
    x0 = (1200 - total) / 2
    y0 = 230
    defs, body, _, _ = mark(x0=x0, y0=y0, scale=scale, gradient_id='kbs')
    d, _ = wordmark('kumobeat', size, x0 + mw + 28, y0 + mh - 4)
    line, lw = wordmark('It plays. You steer.', 40, 0, 0, tracking=0)
    line, _ = wordmark('It plays. You steer.', 40, (1200 - lw) / 2, y0 + mh + 110, tracking=0)
    card = write('kumobeat-card.svg', svg(1200, 630, f'<defs>{defs}</defs>{body}<path d="{d}" fill="{PAPER}"/><path d="{line}" fill="#9298a4"/>', NIGHT))
    png(m, 'kumobeat-mark-256.png', 256)
    png(tile, 'kumobeat-icon-512.png', 512)
    png(tile, 'apple-touch-icon.png', 180)
    png(card, 'kumobeat-card.png', 1200)
    png(OUT / 'kumobeat-logo.svg', 'kumobeat-logo.png', 1200)
    print('written to', OUT)


main()
