"""
PNG (RGBA, 512 px) → WebP das molduras 3D em public/nitro/frames3d:
  <nome>-256.webp e <nome>-128.webp (loop, 12 fps) e <nome>-still.webp (384 px, quadro 0).
Uso: python3 post.py <pasta-png> <destino> <nome>
"""
import sys, glob, os
from PIL import Image
src, dst, name = sys.argv[1:4]
os.makedirs(dst, exist_ok=True)
fs = sorted(glob.glob(os.path.join(src, 'f_*.png')))
ims = [Image.open(f).convert('RGBA') for f in fs]
ims[0].resize((384, 384), Image.LANCZOS).save(os.path.join(dst, f'{name}-still.webp'), 'WEBP', quality=88, method=6)
for sz, q in ((256, 80), (128, 82)):
    fr = [im.resize((sz, sz), Image.LANCZOS) for im in ims]
    fr[0].save(os.path.join(dst, f'{name}-{sz}.webp'), 'WEBP', save_all=True, append_images=fr[1:], duration=83, loop=0,
               quality=q, method=6, minimize_size=True, allow_mixed=False)
for f in glob.glob(os.path.join(dst, f'{name}-*.webp')):
    print(os.path.basename(f), os.path.getsize(f) // 1024, 'KB')
