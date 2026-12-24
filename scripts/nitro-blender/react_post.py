"""
Monta as reações Nitro: PNGs do react.py -> WebP animado (96 px, 12 fps) + quadro parado.
Uso: python3 scripts/nitro-blender/react_post.py <pasta-png> <destino> <nome> [tamanho=96]
(também usado pelas medalhas: medal_bake.sh)
"""
import sys, glob
from PIL import Image

src, dst, name = sys.argv[1:4]
size = int(sys.argv[4]) if len(sys.argv) > 4 else 96
frames = [Image.open(p).convert('RGBA').resize((size, size), Image.LANCZOS) for p in sorted(glob.glob(src + '/f_*.png'))]
frames[0].save(f'{dst}/{name}.webp', save_all=True, append_images=frames[1:], duration=83, loop=0, quality=82, method=6, lossless=False)
frames[0].save(f'{dst}/{name}-still.webp', quality=88, method=6)
print(name, len(frames), 'quadros')
