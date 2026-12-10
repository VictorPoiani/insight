"""Texturas auxiliares das aberturas (roda com o python do sistema: numpy + PIL)."""
import sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

def hexgrid(path, size=2048, r=46, width=3):
    im = Image.new('L', (size, size), 0); d = ImageDraw.Draw(im)
    w = math.sqrt(3) * r
    for row in range(-1, int(size / (1.5 * r)) + 2):
        for col in range(-1, int(size / w) + 2):
            cx = col * w + (w / 2 if row % 2 else 0); cy = row * 1.5 * r
            pts = [(cx + r * math.cos(math.radians(60 * k + 30)), cy + r * math.sin(math.radians(60 * k + 30))) for k in range(7)]
            d.line(pts, fill=255, width=width)
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(0.8)), np.float32) / 255
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size - 0.5
    fade = np.clip(1 - np.hypot(xx, yy) * 2, 0, 1) ** 1.4
    a = a * fade
    out = np.dstack([np.full_like(a, 255), np.full_like(a, 255), np.full_like(a, 255), a * 255]).astype(np.uint8)
    Image.fromarray(out, 'RGBA').save(path)

if __name__ == '__main__':
    hexgrid(sys.argv[1])
