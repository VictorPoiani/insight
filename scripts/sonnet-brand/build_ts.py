"""Gera src/components/notebook/sonnetGlyphs.ts: os 14 'S' do botão do Sonnet."""
import json, random, math, sys, re
sys.path.insert(0, sys.argv[1]); from glyphs import text_path, rounded
FD = sys.argv[2]; OUT = sys.argv[3]

def fit(font, h, cx=16, cy=16, maxw=None):
    _, (x0, y0, x1, y1) = text_path(f'{FD}/{font}.ttf', 'S', size=100)
    k = h / (y1 - y0)
    if maxw and (x1 - x0) * k > maxw: k = maxw / (x1 - x0)
    d, _ = text_path(f'{FD}/{font}.ttf', 'S', size=100, post=(k, cx - (x0 + x1) / 2 * k, cy - (y0 + y1) / 2 * k))
    return re.sub(r'-?\d+\.\d+', lambda m: f'{float(m.group()):.2f}'.rstrip('0').rstrip('.'), d)

def torn(seed, x0=3.5, y0=3.5, x1=28.5, y1=28.5, amp=0.9, n=9):
    r = random.Random(seed); pts = []
    def edge(ax, ay, bx, by):
        for i in range(n):
            t = i / n
            j = (r.random() - 0.5) * 2 * amp
            x = ax + (bx - ax) * t; y = ay + (by - ay) * t
            if ax == bx: x += j
            else: y += j
            pts.append(f'{x:.1f} {y:.1f}')
    edge(x0, y0, x1, y0); edge(x1, y0, x1, y1); edge(x1, y1, x0, y1); edge(x0, y1, x0, y0)
    return 'M' + ' L'.join(pts) + 'Z'

STYLES = [
  # id, fonte, altura do S, papel, cor do papel, cor da letra, extra, rotação
  dict(id='colagem-teal', font='Bungee', h=17, paper='torn', bg='#0e5a6b', fg='#f5e04a', stroke='#1b2a10', rot=-9),
  dict(id='colagem-oliva', font='Abril_Fatface', h=19, paper='torn', bg='#8b8a4a', fg='#c8312b', shadow='#f2c6c4', rot=6),
  dict(id='rosa-amarelo', font='Shrikhand', h=17, paper='torn', bg='#e8577e', fg='#ffe066', rot=-4),
  dict(id='bodoni', font='Bodoni_Moda_wght_900', h=21, paper='card', bg='#f4efe6', fg='#111111', rot=3),
  dict(id='lilas', font='Pacifico', h=17, paper='circle', bg='#c9b4f0', fg='#ffffff', rot=-6),
  dict(id='ouro', font='Great_Vibes', h=24, paper='none', fg='url(#snGold)', rot=0, maxw=27),
  dict(id='gibi', font='Bangers', h=17, paper='burst', bg='#ffd43b', fg='#e8312b', stroke='#111111', rot=-5),
  dict(id='gotica', font='UnifrakturMaguntia', h=20, paper='card', bg='#e9dcc0', fg='#3b2412', rot=-3),
  dict(id='neon', font='Monoton', h=20, paper='card', bg='#120a1f', fg='#ff4fd8', glow=True, rot=0),
  dict(id='pixel', font='Press_Start_2P', h=15, paper='card', bg='#0b1d10', fg='#4ade80', rot=0),
  dict(id='datilo', font='Special_Elite', h=18, paper='tag', bg='#c9a26b', fg='#2a1d0e', rot=7),
  dict(id='spray', font='Rubik_Spray_Paint', h=19, paper='torn', bg='#d63a2f', fg='#fff7ec', rot=-7),
  dict(id='caderno', font='Caveat_wght_700', h=20, paper='lined', bg='#fbf8ef', fg='#1d4ed8', rot=4, maxw=22),
  dict(id='azul', font='Fraunces_ital_wght_1_900', h=19, paper='torn', bg='#bcd7f5', fg='#1e3a8a', shadow='#ffffff', rot=5),
]

lines = ["/* Gerado por scripts/sonnet-brand/build_ts.py: contornos de 'S' (fontes Google, licença OFL) em viewBox 32×32. */",
         "export type SonnetGlyph = { id: string; paper: string; bg?: string; fg: string; stroke?: string; shadow?: string; glow?: boolean; rot: number; paperPath?: string; d: string };",
         "", "export const SONNET_GLYPHS: SonnetGlyph[] = ["]
for i, s in enumerate(STYLES):
    d = fit(s['font'], s['h'], maxw=s.get('maxw', 24))
    pp = torn(i * 7 + 3) if s['paper'] == 'torn' else None
    if s['paper'] == 'tag': pp = 'M9 4h17a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H9l-5-6V10z'
    if s['paper'] == 'burst':
        pts = []
        for k in range(24):
            a = k / 24 * math.tau; r = 15 if k % 2 == 0 else 11.5
            pts.append(f'{16+r*math.cos(a):.1f} {16+r*math.sin(a):.1f}')
        pp = 'M' + ' L'.join(pts) + 'Z'
    obj = {k: v for k, v in dict(id=s['id'], paper=s['paper'], bg=s.get('bg'), fg=s['fg'], stroke=s.get('stroke'), shadow=s.get('shadow'), glow=s.get('glow'), rot=s['rot'], paperPath=pp, d=d).items() if v is not None}
    lines.append('  ' + json.dumps(obj, ensure_ascii=False) + ',')
lines.append('];')
open(OUT, 'w').write('\n'.join(lines) + '\n')
print('ok', sum(len(l) for l in lines))
