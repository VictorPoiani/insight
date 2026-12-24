"""
Converte os EXR do Blender nos WebP das molduras do Nitro.
Uso: python3 scripts/nitro-blender/post.py <pasta-exr> <destino> <nome> [modo]
  modo "still": usa o quadro 0 e grava <nome>-still.webp (384 px)
  modo "anim" : usa todos os quadros e grava <nome>-128.webp e <nome>-256.webp (12 fps)
  modo "sheet": folha de contato para revisão (<destino>/<nome>-sheet.png)

Os efeitos são luz: no EXR a cor vem somada (pré-multiplicada) e o alfa só cobre a
fumaça. Para funcionar em qualquer fundo, o alfa final é o maior entre a
cobertura e o brilho, e a cor é dividida por ele.
"""
import sys, os, glob
import numpy as np
import OpenEXR
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from presets import PRESETS

src, dst, name = sys.argv[1], sys.argv[2], sys.argv[3]
mode = sys.argv[4] if len(sys.argv) > 4 else 'still'
P = PRESETS[name]
EXPOSURE = P['exposure']
R = 0.25  # raio do avatar (fração da largura), igual ao shader
GLOW = P['glow']

def read(path):
    with OpenEXR.File(path) as f:
        ch = f.channels()
        if 'RGBA' in ch:
            px = np.asarray(ch['RGBA'].pixels, dtype=np.float32)
        else:
            px = np.dstack([np.asarray(ch[c].pixels, dtype=np.float32) for c in 'RGBA'])
    return px

def to_srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)

def _box(a, r, axis):
    # média móvel de raio r ao longo de um eixo (bordas repetidas)
    pad = [(0, 0)] * a.ndim; pad[axis] = (r + 1, r)
    c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis)
    hi = np.take(c, range(2 * r + 1, c.shape[axis]), axis=axis)
    lo = np.take(c, range(0, c.shape[axis] - 2 * r - 1), axis=axis)
    return (hi - lo) / (2 * r + 1)

def blur(a, radius):
    """Desfoque gaussiano aproximado (três médias móveis em x e em y)."""
    r = max(1, int(round(radius * 0.8)))
    for _ in range(3):
        a = _box(_box(a, r, 0), r, 1)
    return a

def _dot(xx, yy, x, y, size):
    return np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (2 * size * size))

def particles(h, phase, kind, color, seed=7):
    """Partículas desenhadas como luz, em loop (phase 0..1 fecha o ciclo)."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, h, 3), np.float32)
    yy, xx = np.mgrid[0:h, 0:h].astype(np.float32) / h - 0.5
    col = np.array(color, np.float32)
    if kind in ('embers', 'sparks', 'wisps'):
        n = {'embers': 11, 'sparks': 16, 'wisps': 9}[kind]
        for i in range(n):
            ang = rng.uniform(0.15, 0.85) * np.pi if kind == 'embers' else rng.uniform(0, 2 * np.pi)
            off = rng.uniform(0, 1); sway = rng.uniform(-0.03, 0.03)
            size = rng.uniform(0.0018, 0.0032) if kind != 'wisps' else rng.uniform(0.004, 0.007)
            reps = 2 if kind == 'sparks' else 1                 # faíscas: rápidas, duas por ciclo
            life = (phase * reps + off) % 1.0
            reach = {'embers': 0.17, 'sparks': 0.12, 'wisps': 0.13}[kind]
            r = R + 0.035 + life * reach
            x = np.cos(ang) * r + np.sin(life * 6.28 + i) * sway
            y = -(np.sin(ang) * r) - (life * 0.04 if kind != 'sparks' else 0)
            fade = np.sin(np.pi * life) ** 1.5
            g = _dot(xx, yy, x, y, size) * fade
            if kind == 'sparks':  # rastro curto na direção do movimento
                for k in (1, 2, 3):
                    rk = r - k * 0.008
                    g = g + _dot(xx, yy, np.cos(ang) * rk, -np.sin(ang) * rk, size * 0.8) * fade * (0.5 ** k)
            out += g[..., None] * col
    elif kind == 'stars':
        for i in range(22):
            ang = rng.uniform(0, 2 * np.pi); r = R + rng.uniform(0.06, 0.22)
            tw = 0.5 + 0.5 * np.sin(2 * np.pi * (phase * (1 + i % 2) + rng.uniform(0, 1)))
            size = rng.uniform(0.0012, 0.0026)
            out += (_dot(xx, yy, np.cos(ang) * r, -np.sin(ang) * r, size) * tw ** 2)[..., None] * col
    elif kind == 'eyes':
        # pares de olhos no meio da fumaça; cada par pisca uma vez por ciclo
        for i, (ang, sc) in enumerate([(-0.55, 1.0), (-0.85, 0.75), (2.5, 0.8)]):
            r = R + 0.06
            cx, cy = np.cos(ang) * r, -np.sin(ang) * r
            blink = phase * 1.0 + i * 0.37
            open_ = 1.0 - np.exp(-((blink % 1.0 - 0.5) ** 2) / 0.0008)   # fecha rápido no meio
            for sx in (-1, 1):
                ex = cx + sx * 0.016 * sc
                g = np.exp(-((xx - ex) ** 2) / (2 * (0.0055 * sc) ** 2) - ((yy - cy) ** 2) / (2 * (0.0032 * sc * max(open_, 0.08)) ** 2))
                out += g[..., None] * col * open_
    return out

def finish(px, phase=0.0):
    rgb, alpha = px[..., :3], np.clip(px[..., 3:4], 0, 1)
    h = rgb.shape[0]
    # brilho suave em volta das chamas (halo), somado como luz
    halo = blur(rgb, h * P['glow_r'][0]) * 0.7 + blur(rgb, h * P['glow_r'][1]) * 0.3
    rgb = rgb + halo * GLOW
    # silhueta só do efeito (sem partículas), usada pelo traço de cartoon
    core = to_srgb(1.0 - np.exp(-(px[..., :3]) * EXPOSURE)).max(axis=2, keepdims=True)
    if P.get('parts'):
        pr = particles(h, phase, P['parts'], P['parts_color'])
        rgb = rgb + pr
    lin = 1.0 - np.exp(-rgb * EXPOSURE)               # tone map suave (não estoura)
    e = to_srgb(lin)
    # alfa um pouco mais "cheio" que o brilho: em fundo claro a chama não fica desbotada
    a = np.clip(np.maximum(alpha, e.max(axis=2, keepdims=True)), 0, 1) ** 0.75
    # nada dentro do círculo do avatar: a moldura fica por cima da foto
    yy, xx = np.mgrid[0:h, 0:h]
    rr = np.hypot(xx + 0.5 - h / 2, yy + 0.5 - h / 2) / h
    a = a * np.clip((rr - (R - 0.004)) / 0.006, 0, 1)[..., None]
    col = np.where(a > 1e-4, e / np.maximum(a, 1e-4), 0)
    col = col / np.maximum(col.max(axis=2, keepdims=True), 1)  # sem estourar canal
    if P.get('ink'):
        # traço de cartoon: contorno fino escuro por fora da silhueta (dá leitura no fundo claro)
        solid = np.clip((np.maximum(core, alpha) - 0.5) * 6, 0, 1)
        ring = np.clip(blur(solid, h * 0.0035) * 2.2, 0, 1) - solid
        ink = np.clip(ring, 0, 1) * P['ink'][3]
        ink_col = np.array(P['ink'][:3], np.float32)
        # composição: chama por cima do traço
        out_a = a + ink * (1 - a)
        col = np.where(out_a > 1e-4, (col * a + ink_col * ink * (1 - a)) / np.maximum(out_a, 1e-4), col)
        a = out_a
    out = np.concatenate([np.clip(col, 0, 1), a], axis=2)
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA')

files = sorted(glob.glob(os.path.join(src, '*.exr')))
os.makedirs(dst, exist_ok=True)
if mode == 'still':
    finish(read(files[0])).resize((384, 384), Image.LANCZOS).save(os.path.join(dst, f'{name}-still.webp'), quality=90, method=6)
elif mode == 'anim':
    full = [finish(read(f), i / len(files)) for i, f in enumerate(files)]
    # 128: listas e cartões · 256: perfil (no lugar do shader ao vivo)
    for size in (128, 256):
        frames = [im if im.width == size else im.resize((size, size), Image.LANCZOS) for im in full]
        frames[0].save(os.path.join(dst, f'{name}-{size}.webp'), save_all=True, append_images=frames[1:],
                       duration=round(2500 / len(frames)), loop=0, quality=75, alpha_quality=70, method=6)
else:
    ims = [finish(read(f), i / len(files)) for i, f in enumerate(files)]
    w = ims[0].width; n = len(ims); cols = min(n, 6); rows = (n + cols - 1) // cols
    sheet = Image.new('RGBA', (w * cols, w * rows * 2), (0, 0, 0, 255))
    for i, im in enumerate(ims):
        for j, bg in enumerate([(18, 18, 22, 255), (245, 240, 232, 255)]):
            b = Image.new('RGBA', im.size, bg); b.alpha_composite(im)
            sheet.paste(b, ((i % cols) * w, ((i // cols) * 2 + j) * w))
    sheet.convert('RGB').save(os.path.join(dst, f'{name}-sheet.png'))
print('ok', mode, len(files))
