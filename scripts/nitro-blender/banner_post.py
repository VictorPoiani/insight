"""
Junta os EXR de um banner num MP4 em loop e num pôster WebP.
Uso: python3 scripts/nitro-blender/banner_post.py <pasta-exr> <destino> <nome> [sheet]
  grava <destino>/<nome>.mp4 (24 fps, sem áudio) e <destino>/<nome>.webp
  "sheet": só uma folha de revisão com 3 quadros em <destino>/<nome>-sheet.png

A luz vem somada (emissão sobre fundo transparente). Aqui ela ganha o degradê de
fundo, a exposição (1 − e^(−x), que nunca estoura) e as partículas, que também
fecham o loop (voltas inteiras por loop).
"""
import sys, os, glob, subprocess, tempfile
import numpy as np
import OpenEXR
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from banner_presets import BANNERS

src, dst, name = sys.argv[1], sys.argv[2], sys.argv[3]
mode = sys.argv[4] if len(sys.argv) > 4 else 'video'
P = BANNERS[name]

def read(path):
    with OpenEXR.File(path) as f:
        ch = f.channels()
        if 'RGBA' in ch:
            px = np.asarray(ch['RGBA'].pixels, dtype=np.float32)
        else:
            px = np.dstack([np.asarray(ch[c].pixels, dtype=np.float32) for c in 'RGBA'])
    return px[..., :3]

def to_srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)

def to_lin(c):
    c = np.asarray(c, dtype=np.float32) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def background(h, w):
    xs = np.linspace(0, 1, w, dtype=np.float32)
    stops = P['bg']
    pos = np.array([p for p, _ in stops], dtype=np.float32)
    cols = np.array([to_lin(c) for _, c in stops], dtype=np.float32)
    row = np.stack([np.interp(xs, pos, cols[:, k]) for k in range(3)], axis=-1)
    # vinheta suave em cima e embaixo
    ys = np.linspace(-1, 1, h, dtype=np.float32)[:, None, None]
    return row[None, :, :] * (1.0 - 0.25 * ys ** 2)

def splat(img, x, y, r, color, amount):
    h, w, _ = img.shape
    x0, x1 = int(max(0, x - 3 * r)), int(min(w, x + 3 * r + 1))
    y0, y1 = int(max(0, y - 3 * r)), int(min(h, y + 3 * r + 1))
    if x0 >= x1 or y0 >= y1: return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    g = np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (2 * r * r))[..., None]
    img[y0:y1, x0:x1] += g * color * amount

def particles(img, phase):
    kind, count, rgb = P['particles']
    h, w, _ = img.shape
    rng = np.random.default_rng(11)
    col = to_lin(rgb)
    s = w / 1200.0
    for i in range(count):
        u, v, k, ph, sz = rng.random(5)
        if kind == 'stars':
            # piscam (1 ou 2 vezes por loop), sem andar
            tw = 0.55 + 0.45 * np.sin(2 * np.pi * (phase * (1 + int(k * 2)) + ph))
            splat(img, u * w, v * h, (0.6 + sz * 1.0) * s, col, (0.5 + 1.5 * sz ** 3) * tw)
        elif kind == 'embers':
            # sobem do chão uma volta inteira por loop, balançando
            yy = (1.0 - ((v + phase) % 1.0)) * h * 1.1
            life = 1.0 - ((v + phase) % 1.0)
            xx = (u * w + np.sin(2 * np.pi * (phase * 2 + ph)) * 12 * s)
            splat(img, xx, yy, (0.8 + sz * 1.2) * s, col, 2.5 * life ** 1.5)
        elif kind == 'plankton':
            # deriva lenta para a direita, brilho pulsando
            xx = ((u + phase) % 1.0) * w
            yy = (0.35 + 0.65 * v) * h + np.sin(2 * np.pi * (phase + ph)) * 6 * s
            tw = 0.5 + 0.5 * np.sin(2 * np.pi * (phase * 2 + ph))
            splat(img, xx, yy, (0.7 + sz) * s, col, 1.2 * tw * (0.3 + v))

def compose(path, phase):
    light = read(path)
    h, w, _ = light.shape
    bg = background(h, w)
    k = P['exposure']
    img = bg + (1.0 - np.exp(-light * k))
    particles(img, phase)
    img = np.clip(img, 0.0, 1.0)
    return Image.fromarray((to_srgb(img) * 255 + 0.5).astype(np.uint8), 'RGB')

files = sorted(glob.glob(os.path.join(src, '*.exr')))
n = len(files)
os.makedirs(dst, exist_ok=True)

if mode == 'sheet':
    picks = [0, n // 3, (2 * n) // 3] if n >= 3 else list(range(n))
    frames = [compose(files[i], i / n) for i in picks]
    W, H = frames[0].size
    sheet = Image.new('RGB', (W, H * len(frames)))
    for j, f in enumerate(frames):
        sheet.paste(f, (0, H * j))
    sheet.save(os.path.join(dst, f'{name}-sheet.png'))
    print('ok sheet', len(frames))
    sys.exit(0)

with tempfile.TemporaryDirectory() as tmp:
    for i, f in enumerate(files):
        im = compose(f, i / n)
        im.save(os.path.join(tmp, f'{i:04d}.png'))
        if i == 0:
            im.save(os.path.join(dst, f'{name}.webp'), 'WEBP', quality=80, method=6)
    subprocess.run([
        'ffmpeg', '-y', '-loglevel', 'error', '-framerate', '24', '-i', os.path.join(tmp, '%04d.png'),
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart', '-an', os.path.join(dst, f'{name}.mp4'),
    ], check=True)
print('ok', name, n, 'quadros')
