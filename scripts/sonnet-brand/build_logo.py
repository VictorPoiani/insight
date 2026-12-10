"""Gera src/components/notebook/sonnetLogo.ts: a logo do Sonnet (S de colagem, viewBox 0 0 100 100).
Uso: python3 build_logo.py <pasta com os .ttf do Google Fonts> <saída.ts>"""
import sys, os, re, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glyphs import text_path
FD, OUT = sys.argv[1], sys.argv[2]

def torn(seed, x0, y0, x1, y1, amp, n=10):
    r = random.Random(seed); pts = []
    def edge(ax, ay, bx, by):
        for i in range(n):
            t = i / n; j = (r.random() - .5) * 2 * amp
            x = ax + (bx - ax) * t; y = ay + (by - ay) * t
            if ax == bx: x += j
            else: y += j
            pts.append(f'{x:.1f} {y:.1f}')
    edge(x0, y0, x1, y0); edge(x1, y0, x1, y1); edge(x1, y1, x0, y1); edge(x0, y1, x0, y0)
    return 'M' + ' L'.join(pts) + 'Z'

f = f'{FD}/Abril_Fatface.ttf'
_, (x0, y0, x1, y1) = text_path(f, 'S')
bx, by, bw, bh = 30, 24, 40, 52
k = min(bw / (x1 - x0), bh / (y1 - y0))
d, _ = text_path(f, 'S', post=(k, bx + bw / 2 - (x0 + x1) / 2 * k, by + bh / 2 - (y0 + y1) / 2 * k))
d = re.sub(r'-?\d+\.\d+', lambda m: f'{float(m.group()):.2f}'.rstrip('0').rstrip('.'), d)
open(OUT, 'w').write(f'''/* Gerado por scripts/sonnet-brand/build_logo.py. Logo do Sonnet: um S (Abril Fatface, OFL) recortado
   e colado em dois papéis rasgados. viewBox 0 0 100 100. */
export const SONNET_LOGO = {{
  back: '{torn(11, 18, 16, 84, 82, 2.2)}',
  front: '{torn(4, 16, 14, 84, 86, 2.2)}',
  s: '{d}',
}};
''')
print('ok')
