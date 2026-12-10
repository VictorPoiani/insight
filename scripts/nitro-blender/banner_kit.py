"""
Kit dos banners de cena do Nitro (numpy + Pillow, sem Blender).

Tudo é desenhado em luz linear num quadro 3:1 e fecha o loop por construção:
  - partículas andam voltas inteiras por loop (ou nascem e morrem dentro dele);
  - texturas que deslizam usam a mistura de dois ramos (o mesmo truque das molduras):
    o ramo deslocado de um período inteiro entra enquanto o outro sai.

Coordenadas: u ∈ [0, 3) da esquerda para a direita, v ∈ [0, 1) de cima para baixo
(1 unidade = altura do banner).
"""
import numpy as np
from PIL import Image, ImageDraw

F = np.float32


class Frame:
    def __init__(self, w=1200):
        self.W = w
        self.H = w // 3
        self.s = self.H / 400.0                       # escala de pixels (400 px = referência)
        ys, xs = np.mgrid[0:self.H, 0:self.W].astype(F)
        self.u = (xs + 0.5) / self.H
        self.v = (ys + 0.5) / self.H


# ---------------------------------------------------------------------------
# cor
# ---------------------------------------------------------------------------

def lin(c):
    """sRGB 0..255 (tupla ou hex) → linear."""
    if isinstance(c, str):
        c = tuple(int(c.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4))
    c = np.asarray(c, dtype=F) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(F)


def to_srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def ramp(t, stops):
    """Rampa de cor: stops = [(pos, cor), ...]; t é um array qualquer → (..., 3)."""
    pos = np.array([p for p, _ in stops], dtype=F)
    cols = np.array([lin(c) for _, c in stops], dtype=F)
    t = np.asarray(t, dtype=F)
    return np.stack([np.interp(t, pos, cols[:, k]) for k in range(3)], axis=-1).astype(F)


def vgrad(fr, stops):
    return np.broadcast_to(ramp(fr.v[:, :1], stops), (fr.H, fr.W, 3)).copy()


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def tonemap(x, knee=0.72):
    """Ombro suave: abaixo do joelho fica igual, acima encosta em 1 sem estourar."""
    k = knee
    return np.where(x < k, x, k + (1 - k) * (1 - np.exp(-(x - k) / (1 - k)))).astype(F)


# ---------------------------------------------------------------------------
# ruído (valor, com período opcional em x) e fbm
# ---------------------------------------------------------------------------

_rng = np.random.default_rng(7)
_PERM = np.concatenate([_rng.permutation(256)] * 2).astype(np.int32)
_VAL = _rng.random(256).astype(F)


def vnoise(x, y, seed=0, px=None):
    xi = np.floor(x).astype(np.int32)
    yi = np.floor(y).astype(np.int32)
    xf = (x - xi).astype(F)
    yf = (y - yi).astype(F)
    a_, b_ = xf * xf * (3 - 2 * xf), yf * yf * (3 - 2 * yf)
    x0, x1 = xi, xi + 1
    if px:
        x0, x1 = np.mod(x0, px), np.mod(x1, px)
    sd = seed * 57

    def h(i, j):
        return _VAL[_PERM[(_PERM[(i + sd) & 255] + j) & 255]]

    a, b, c, d = h(x0, yi), h(x1, yi), h(x0, yi + 1), h(x1, yi + 1)
    return a + (b - a) * a_ + (c - a) * b_ + (a - b - c + d) * a_ * b_


def fbm(x, y, octaves=5, seed=0, gain=0.5, lac=2.0, px=None):
    tot, amp, norm = 0.0, 1.0, 0.0
    for o in range(octaves):
        tot = tot + amp * vnoise(x, y, seed + o * 13, px)
        norm += amp
        x, y = x * lac + 17.3, y * lac + 9.1
        if px:
            px = int(px * lac)
        amp *= gain
    return (tot / norm).astype(F)


def loop_fbm(x, y, phase, dx=0.0, dy=0.0, **kw):
    """fbm que desliza (dx, dy) por loop e emenda: dois ramos, contraste compensado."""
    a = phase
    f0 = fbm(x - dx * phase, y - dy * phase, **kw)
    f1 = fbm(x - dx * (phase - 1), y - dy * (phase - 1), **kw)
    k = 1.0 / np.sqrt((1 - a) ** 2 + a ** 2)
    return (0.5 + ((1 - a) * (f0 - 0.5) + a * (f1 - 0.5)) * k).astype(F)


def ihash(*ints, seed=0):
    h = np.full(np.shape(ints[0]), (seed * 2654435761) & 0xffffffff, dtype=np.uint32)
    with np.errstate(over='ignore'):
        for k in ints:
            h = h ^ (np.asarray(k).astype(np.int64).astype(np.uint32) * np.uint32(0x9E3779B1))
            h = (h ^ (h >> np.uint32(15))) * np.uint32(0x85EBCA77)
            h = h ^ (h >> np.uint32(13))
            h = h * np.uint32(0xC2B2AE3D)
            h = h ^ (h >> np.uint32(16))
    return ((h & np.uint32(0xffffff)).astype(F) / F(0xffffff))


# ---------------------------------------------------------------------------
# desfoque e brilho
# ---------------------------------------------------------------------------

def _box(a, r, axis):
    n = a.shape[axis]
    pad = [(0, 0)] * a.ndim
    pad[axis] = (r + 1, r)
    c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis, dtype=F)
    hi = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis)
    lo = np.take(c, np.arange(0, n), axis=axis)
    return (hi - lo) / (2 * r + 1)


def blur(a, sigma):
    """Gaussiana aproximada (3 caixas por eixo). Sigmas grandes rodam em resolução menor."""
    if sigma < 0.6:
        return a
    if sigma > 6:
        f = int(sigma // 3)
        h, w = a.shape[:2]
        h2, w2 = h // f, w // f
        small = a[:h2 * f, :w2 * f].reshape(h2, f, w2, f, *a.shape[2:]).mean(axis=(1, 3))
        small = blur(small, sigma / f)
        return upscale(small, h, w)
    r = max(1, int(round(sigma)))
    for _ in range(3):
        a = _box(a, r, 0)
        a = _box(a, r, 1)
    return a


def upscale(a, h, w):
    chans = a.shape[2] if a.ndim == 3 else 0
    if chans == 0:
        return np.asarray(Image.fromarray(a.astype(F), 'F').resize((w, h), Image.BILINEAR), dtype=F)
    return np.stack([np.asarray(Image.fromarray(np.ascontiguousarray(a[..., k]).astype(F), 'F')
                                .resize((w, h), Image.BILINEAR), dtype=F) for k in range(chans)], axis=-1)


def bloom(img, fr, amount=0.35, radii=(4, 14, 40), threshold=0.5):
    bright = np.maximum(img - threshold, 0)
    out = img.copy()
    for i, r in enumerate(radii):
        out += blur(bright, r * fr.s) * (amount / (i + 1))
    return out


# ---------------------------------------------------------------------------
# carimbos (partículas)
# ---------------------------------------------------------------------------

def stamp(img, x, y, r, color, amount=1.0, sx=1.0, sy=1.0, ang=0.0):
    """Gaussiana (opcionalmente elíptica e girada) somada em img. x, y em pixels."""
    h, w = img.shape[:2]
    R = 3 * r * max(sx, sy)
    x0, x1 = int(max(0, x - R)), int(min(w, x + R + 1))
    y0, y1 = int(max(0, y - R)), int(min(h, y + R + 1))
    if x0 >= x1 or y0 >= y1:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(F)
    dx, dy = xx + 0.5 - x, yy + 0.5 - y
    if ang:
        c, s = np.cos(ang), np.sin(ang)
        dx, dy = c * dx + s * dy, -s * dx + c * dy
    g = np.exp(-((dx / sx) ** 2 + (dy / sy) ** 2) / (2 * r * r))
    img[y0:y1, x0:x1] += g[..., None] * (np.asarray(color, dtype=F) * amount)


def sparkle(img, x, y, size, color, amount=1.0):
    """Estrela de quatro pontas (brilho de lente)."""
    stamp(img, x, y, size * 0.35, color, amount * 1.4)
    stamp(img, x, y, size * 0.25, color, amount * 0.5, sx=6, sy=0.5)
    stamp(img, x, y, size * 0.25, color, amount * 0.5, sx=0.5, sy=6)


# ---------------------------------------------------------------------------
# desenho vetorial (Pillow, superamostrado)
# ---------------------------------------------------------------------------

SS = 3


class Pen:
    """Desenha cor e cobertura ao mesmo tempo; coordenadas nas unidades (u, v)."""

    def __init__(self, fr):
        self.fr = fr
        self.k = fr.H * SS
        self.rgb = Image.new('RGB', (fr.W * SS, fr.H * SS), (0, 0, 0))
        self.a = Image.new('L', (fr.W * SS, fr.H * SS), 0)
        self.dc = ImageDraw.Draw(self.rgb)
        self.da = ImageDraw.Draw(self.a)

    def P(self, pts):
        return [(x * self.k, y * self.k) for x, y in pts]

    def poly(self, pts, color=(255, 255, 255), alpha=255):
        p = self.P(pts)
        self.dc.polygon(p, fill=tuple(color))
        self.da.polygon(p, fill=alpha)

    def line(self, pts, width, color=(255, 255, 255), alpha=255):
        p = self.P(pts)
        wd = max(1, int(round(width * self.k)))
        self.dc.line(p, fill=tuple(color), width=wd, joint='curve')
        self.da.line(p, fill=alpha, width=wd, joint='curve')
        r = wd / 2
        for x, y in (p[0], p[-1]):
            self.dc.ellipse([x - r, y - r, x + r, y + r], fill=tuple(color))
            self.da.ellipse([x - r, y - r, x + r, y + r], fill=alpha)

    def ellipse(self, cx, cy, rx, ry, color=(255, 255, 255), alpha=255):
        b = [(cx - rx) * self.k, (cy - ry) * self.k, (cx + rx) * self.k, (cy + ry) * self.k]
        self.dc.ellipse(b, fill=tuple(color))
        self.da.ellipse(b, fill=alpha)

    def done(self):
        """→ (cor linear, alfa) em resolução final."""
        W, H = self.fr.W, self.fr.H
        a = np.asarray(self.a.resize((W, H), Image.BOX), dtype=F) / 255.0
        c = np.asarray(self.rgb.resize((W, H), Image.BOX), dtype=F) / 255.0
        straight = np.where(a[..., None] > 1e-4, c / np.maximum(a[..., None], 1e-4), 0)
        return lin(np.clip(straight, 0, 1) * 255), a


def over(img, col, alpha):
    """Compõe uma camada (cor linear direta + alfa) por cima."""
    a = alpha[..., None] if alpha.ndim == 2 else alpha
    return img * (1 - a) + col * a


def mask_poly(fr, pts):
    pen = Pen(fr)
    pen.poly(pts)
    return pen.done()[1]


# ---------------------------------------------------------------------------
# saída
# ---------------------------------------------------------------------------

_DITHER = None


def encode(img):
    global _DITHER
    h, w = img.shape[:2]
    if _DITHER is None or _DITHER.shape[:2] != (h, w):
        _DITHER = (np.random.default_rng(3).random((h, w, 1)).astype(F) - 0.5) / 255.0
    out = to_srgb(tonemap(np.maximum(img, 0))) + _DITHER
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')
