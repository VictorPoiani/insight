"""Extrai contornos de texto das fontes como path SVG (unidades em em*1000, y para baixo)."""
import sys, json, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

def text_path(font_path, text, size=100, tracking=0, post=(1, 0, 0)):
    f = TTFont(font_path)
    gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    hmtx = f['hmtx']; sc = size / upm
    pen = SVGPathPen(gs); bp = BoundsPen(gs)
    x = 0
    for ch in text:
        g = cmap[ord(ch)]
        k, ox, oy = post
        t = (sc * k, 0, 0, -sc * k, x * k + ox, oy)
        gs[g].draw(TransformPen(pen, t)); gs[g].draw(TransformPen(bp, t))
        x += hmtx[g][0] * sc + tracking
    b = bp.bounds
    return pen.getCommands(), b

def rounded(d):
    import re
    return re.sub(r'-?\d+\.\d+', lambda m: f'{float(m.group()):.1f}'.rstrip('0').rstrip('.'), d)

if __name__ == '__main__':
    fdir, text = sys.argv[1], sys.argv[2]
    out = {}
    for fn in sorted(os.listdir(fdir)):
        if not fn.endswith('.ttf'): continue
        d, b = text_path(os.path.join(fdir, fn), text)
        out[fn[:-4]] = {'d': rounded(d), 'box': [round(v, 1) for v in b]}
    json.dump(out, sys.stdout)
