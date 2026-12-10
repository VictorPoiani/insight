"""
Banners de cena do Nitro (paisagens, festas e lugares), renderizados com numpy.

Uso:
  python3 scripts/nitro-blender/banner_scenes.py <nome> <destino> [video|sheet] [largura=1200]
    video → <destino>/<nome>.mp4 (24 fps, loop perfeito, sem áudio) + <nome>.webp (pôster)
    sheet → <destino>/<nome>-sheet.png (três quadros, para revisão)

Cada cena é uma função que prepara o que é fixo e devolve render(fase) → imagem linear,
com fase ∈ [0, 1) ao longo do loop. Ver banner_kit.py para as ferramentas.
"""
import sys, os, math, subprocess, tempfile
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from banner_kit import (F, Frame, lin, ramp, vgrad, smooth, fbm, loop_fbm, vnoise, ihash, blur,
                        bloom, stamp, sparkle, Pen, over, mask_poly, encode)

TAU = 2 * math.pi
SCENES = {}


def scene(name, frames=96, poster=0.0):
    def deco(fn):
        SCENES[name] = dict(fn=fn, frames=frames, poster=poster)
        return fn
    return deco


def stars_layer(fr, n, seed, vmax=1.0, size=(0.5, 1.4), color=(235, 240, 255), groups=3):
    """Estrelas fixas em grupos que piscam defasados: render(fase) → imagem."""
    rng = np.random.default_rng(seed)
    layers = [np.zeros((fr.H, fr.W, 3), F) for _ in range(groups)]
    for i in range(n):
        x, y, s, b = rng.random(4)
        y = y * vmax
        r = (size[0] + (size[1] - size[0]) * s ** 3) * fr.s
        stamp(layers[i % groups], x * fr.W, y * fr.H, r, lin(color), 0.35 + 1.6 * b ** 4)

    def render(phase, depth=0.45):
        out = 0
        for g, L in enumerate(layers):
            out = out + L * (1 - depth + depth * math.sin(TAU * (phase * (1 + g % 2) + g / groups)) ** 2)
        return out
    return render


def branches(pen, x, y, ang, length, width, depth, rng, color, tips, bend=0.35, spread=0.5, shrink=0.72):
    """Galhos recursivos (árvores): ângulo em radianos, 0 = para cima."""
    x2 = x + math.sin(ang) * length
    y2 = y - math.cos(ang) * length
    mx = (x + x2) / 2 + math.cos(ang) * length * bend * (rng.random() - 0.5) * 0.5
    my = (y + y2) / 2 + math.sin(ang) * length * bend * (rng.random() - 0.5) * 0.5
    pen.line([(x, y), (mx, my), (x2, y2)], width, color)
    if depth == 0 or width < 0.0015:
        tips.append((x2, y2))
        return
    kids = 2 if rng.random() < 0.7 else 3
    for k in range(kids):
        a = ang + (k - (kids - 1) / 2) * spread * (0.7 + 0.6 * rng.random()) + (rng.random() - 0.5) * 0.3
        branches(pen, x2, y2, a, length * (shrink + 0.15 * rng.random()), width * 0.68, depth - 1,
                 rng, color, tips, bend, spread, shrink)


def finish(img, fr, amount=0.3, radii=(4, 14, 40), threshold=0.5):
    return bloom(img, fr, amount, radii, threshold)


# ===========================================================================
# 1. IPÊ EM FLOR
# ===========================================================================

@scene('ipe', frames=120, poster=0.3)
def ipe(fr):
    sky = vgrad(fr, [(0.0, (22, 26, 66)), (0.35, (92, 58, 120)), (0.62, (214, 110, 110)),
                     (0.82, (250, 170, 96)), (1.0, (255, 205, 130))])
    sx, sy = 0.75, 0.86
    d = np.sqrt((fr.u - sx) ** 2 + ((fr.v - sy) * 1.2) ** 2)
    sky += lin((255, 190, 110)) * (np.exp(-d / 0.35) * 0.55 + np.exp(-d / 0.06) * 1.4)[..., None]

    # morros ao longe e chão
    pen = Pen(fr)
    xs = np.linspace(0, 3, 90)
    hill = 0.83 - 0.05 * np.sin(xs * 2.1 + 1) - 0.03 * np.sin(xs * 5.3)
    pen.poly([(0, 1.01)] + list(zip(xs, hill)) + [(3, 1.01)], (120, 70, 110))
    far_c, far_a = pen.done()
    pen = Pen(fr)
    ground = 0.93 - 0.02 * np.sin(xs * 1.7 + 2)
    pen.poly([(0, 1.01)] + list(zip(xs, ground)) + [(3, 1.01)], (46, 26, 40))
    near_c, near_a = pen.done()

    # a árvore: tronco e galhos escuros, copa em cachos amarelos
    rng = np.random.default_rng(4)
    pen = Pen(fr)
    tips = []
    tx = 2.25
    pen.poly([(tx - 0.045, 0.96), (tx + 0.045, 0.96), (tx + 0.016, 0.6), (tx - 0.018, 0.6)], (40, 22, 30))
    for a in (-0.7, -0.15, 0.45, 0.95):
        branches(pen, tx, 0.62, a, 0.17, 0.018, 4, rng, (40, 22, 30), tips, spread=0.6)
    wood_c, wood_a = pen.done()

    canopy = Pen(fr)
    blobs = []
    for (x, y) in tips:
        for _ in range(9):
            bx, by = x + (rng.random() - 0.5) * 0.12, y + (rng.random() - 0.6) * 0.08
            r = 0.012 + rng.random() * 0.022
            blobs.append((bx, by, r))
            canopy.ellipse(bx, by, r * 1.25, r, (255, 255, 255))
    _, can_a = canopy.done()
    can_a = np.clip(blur(can_a, 1.2 * fr.s) * 1.15, 0, 1)
    n = 0.55 * fbm(fr.u * 16, fr.v * 16, 3, seed=3) + 0.45 * fbm(fr.u * 70, fr.v * 70, 2, seed=6)
    light = np.clip(1.15 - (fr.u - 1.9) * 0.6 - (fr.v - 0.2) * 0.8, 0.3, 1.2)   # sol à esquerda, embaixo
    shade = smooth(0.25, 0.65, n) * light
    can_c = ramp(shade, [(0.0, (150, 88, 18)), (0.35, (214, 140, 18)), (0.7, (250, 196, 40)), (1.0, (255, 236, 140))])
    rim = np.clip(can_a - blur(can_a, 3 * fr.s), 0, 1)

    # tapete de pétalas no chão
    carpet = np.zeros((fr.H, fr.W, 3), F)
    for _ in range(260):
        x = tx + (rng.random() - 0.5) * 1.3 * rng.random()
        y = 0.935 + rng.random() * 0.06
        stamp(carpet, x * fr.H, y * fr.H, (1.0 + rng.random()) * fr.s, lin((255, 200, 40)), 0.6, sx=2.2, sy=0.8)

    petals = [(rng.random(), rng.random(), rng.random(), rng.random(), rng.integers(1, 3)) for _ in range(110)]
    clouds_u, clouds_v = fr.u * 1.4, fr.v * 7

    def render(p):
        img = sky.copy()
        c = loop_fbm(clouds_u, clouds_v, p, dx=0.35, octaves=4, seed=8)
        band = smooth(0.15, 0.3, fr.v) * (1 - smooth(0.45, 0.62, fr.v))
        img += lin((255, 150, 150))[None, None] * (smooth(0.52, 0.8, c) * band * 0.35)[..., None]
        img = over(img, far_c, far_a)
        img = over(img, near_c, near_a)
        img += carpet
        img = over(img, wood_c, wood_a)
        sway = 1 + 0.08 * np.sin(TAU * p)
        img = over(img, can_c * (0.9 + 0.1 * sway), can_a)
        img += lin((255, 220, 120)) * (rim * 0.35)[..., None]
        for (x0, y0, ph, sz, k) in petals:
            f = (y0 + p * k) % 1.0
            x = (1.6 + x0 * 1.5 - f * 0.55 + 0.03 * math.sin(TAU * (2 * p + ph))) * fr.H
            y = (0.35 + f * 0.7) * fr.H
            ang = TAU * (p * k + ph)
            col = lin((245, 190, 30)) if sz > 0.3 else lin((255, 225, 120))
            stamp(img, x, y, (1.2 + sz * 1.0) * fr.s, col, 0.75, sx=2.0, sy=0.9 + 0.5 * abs(math.sin(ang)), ang=ang)
        return finish(img, fr, 0.22, threshold=0.65)
    return render


# ===========================================================================
# 2. CERRADO DOURADO
# ===========================================================================

@scene('cerrado', frames=96, poster=0.0)
def cerrado(fr):
    hz = 0.78
    sky = vgrad(fr, [(0.0, (34, 24, 70)), (0.3, (110, 50, 90)), (0.6, (226, 110, 70)),
                     (hz, (255, 170, 80)), (1.0, (60, 30, 30))])
    sx, sy, sr = 1.55, 0.7, 0.1
    d = np.sqrt((fr.u - sx) ** 2 + (fr.v - sy) ** 2)
    glow = np.exp(-d / 0.5) * 0.45 + np.exp(-d / 0.14) * 0.6
    ang = np.arctan2(fr.v - sy, fr.u - sx)
    rays = (fbm(np.cos(ang) * 3 + 10, np.sin(ang) * 3 + 10, 3, seed=5) - 0.45).clip(0) * np.exp(-d / 0.9)

    rng = np.random.default_rng(9)
    xs = np.linspace(0, 3, 200)
    pen = Pen(fr)                                    # chapada: mesa de topo reto ao fundo
    top = np.full_like(xs, hz + 0.01)
    top = np.where((xs > 0.2) & (xs < 1.05), hz - 0.07 + 0.004 * np.sin(xs * 40), top)
    top = np.where((xs > 2.1) & (xs < 2.75), hz - 0.05 + 0.004 * np.sin(xs * 33), top)
    top = np.convolve(np.pad(top, 4, mode='edge'), np.ones(9) / 9, 'valid')
    pen.poly([(0, 1.01)] + list(zip(xs, top)) + [(3, 1.01)], (120, 60, 80))
    mesa_c, mesa_a = pen.done()

    pen = Pen(fr)
    pen.poly([(0, 1.01), (0, hz + 0.03)] + [(x, hz + 0.03 + 0.01 * math.sin(x * 4)) for x in np.linspace(0, 3, 60)] + [(3, 1.01)],
             (40, 20, 24))
    for tx, sc in ((0.35, 1.0), (0.95, 0.7), (1.25, 0.5), (2.05, 0.9), (2.6, 1.2), (2.9, 0.6), (0.7, 0.45)):
        base = hz + 0.04
        h = 0.2 * sc
        tips = []
        pts = [(tx, base)]
        x, y = tx, base
        for k in range(5):                          # tronco torto
            x += (rng.random() - 0.5) * 0.04 * sc
            y -= h / 5
            pts.append((x, y))
        pen.line(pts, 0.012 * sc, (30, 15, 18))
        for k in range(3):
            branches(pen, x, y, (k - 1) * 0.9 + (rng.random() - 0.5) * 0.4, 0.06 * sc, 0.007 * sc, 2, rng,
                     (30, 15, 18), tips, bend=0.8, spread=0.9)
        for (bx, by) in tips + [(x, y)]:
            pen.ellipse(bx, by - 0.006 * sc, 0.05 * sc, 0.018 * sc, (30, 15, 18))
    land_c, land_a = pen.done()

    grass = [(rng.random() * 3, rng.random(), rng.random()) for _ in range(420)]
    motes = [tuple(rng.random(5)) for _ in range(90)]

    def render(p):
        img = sky + lin((255, 200, 120)) * (glow + rays * 0.18 * smooth(0.25, 0.7, fr.v))[..., None]
        wob = 0.0012 * np.sin(fr.v * 140 + TAU * p * 3)        # tremor do calor no disco
        ds = np.sqrt((fr.u + wob - sx) ** 2 + (fr.v - sy) ** 2)
        sun = smooth(sr + 0.003, sr - 0.003, ds) * (fr.v < hz + 0.01)
        img = over(img, ramp(fr.v, [(0.6, (255, 236, 180)), (0.8, (255, 170, 90))]) * 1.6, sun)
        img = over(img, mesa_c, mesa_a)
        img = over(img, land_c, land_a)
        pen = Pen(fr)
        for (x, h, ph) in grass:
            b = 0.85 + 0.15 * h
            lean = 0.015 * math.sin(TAU * (p + ph * 0.3) + x * 2)
            pen.line([(x, 1.02), (x + lean * 0.5, 1.02 - (0.08 + 0.1 * h) / 2), (x + lean, 1.02 - 0.08 - 0.1 * h)],
                     0.0035, (22, 12, 14))
        gc, ga = pen.done()
        img = over(img, gc, ga * smooth(0.86, 0.92, fr.v + 0.05))
        for (x0, y0, ph, sz, k) in motes:
            x = ((x0 + p) % 1.0) * fr.W
            y = (0.35 + y0 * 0.6 + 0.02 * math.sin(TAU * (p * 2 + ph))) * fr.H
            tw = 0.5 + 0.5 * math.sin(TAU * (p * 3 + ph))
            stamp(img, x, y, (0.7 + sz) * fr.s, lin((255, 214, 130)), 1.2 * tw)
        return finish(img, fr, 0.3)
    return render


# ===========================================================================
# 3. ENCONTRO DAS ÁGUAS
# ===========================================================================

@scene('encontro', frames=96, poster=0.0)
def encontro(fr):
    u, v = fr.u, fr.v
    rng = np.random.default_rng(2)
    # margens de floresta vistas do alto (copas), em cima e embaixo
    top_edge = 0.13 + 0.03 * fbm(u * 2, np.zeros_like(u) + 3, 3, seed=1) + 0.015 * np.sin(u * 3)
    bot_edge = 0.86 - 0.03 * fbm(u * 2, np.zeros_like(u) + 7, 3, seed=2) - 0.015 * np.sin(u * 2.4 + 1)
    canopy_n = blur(0.6 * fbm(u * 22, v * 22, 3, seed=5) + 0.4 * fbm(u * 60, v * 60, 2, seed=6), 1.0 * fr.s)
    canopy = ramp(canopy_n, [(0.2, (6, 22, 10)), (0.55, (22, 60, 26)), (0.8, (50, 100, 40)), (1, (90, 130, 60))])
    land = np.maximum(smooth(0.004, -0.004, v - top_edge), smooth(-0.004, 0.004, v - bot_edge))
    shore = np.exp(-np.minimum(np.abs(v - top_edge), np.abs(v - bot_edge)) / 0.01)
    glints = [tuple(rng.random(4)) for _ in range(120)]

    def render(p):
        # o Negro (em cima) corre a uns 2 km/h; o Solimões, mais rápido, a uns 5
        w1 = loop_fbm(u * 1.0, v * 2.5, p, dx=0.5, octaves=4, seed=1)
        sw = loop_fbm(u * 2.6, v * 5, p, dx=1.0, octaves=4, seed=7)
        edge = 0.5 + 0.05 * np.sin(u * 2.0 - TAU * p) + 0.14 * (w1 - 0.5)
        dist = v - edge + 0.07 * (sw - 0.5)
        m = smooth(-0.012, 0.012, dist)
        t_neg = loop_fbm(u * 1.2, v * 22, p, dx=0.6, octaves=4, seed=3)
        t_sol = loop_fbm(u * 1.0, v * 16, p, dx=1.6, octaves=4, seed=4)
        neg = ramp(t_neg, [(0, (8, 5, 3)), (0.5, (20, 12, 7)), (1, (40, 26, 16))])
        neg += lin((120, 150, 190)) * (smooth(0.6, 0.9, t_neg) * 0.05)[..., None]       # céu refletido
        sol = ramp(t_sol, [(0, (120, 80, 44)), (0.5, (160, 112, 66)), (1, (200, 150, 96))])
        img = neg * (1 - m[..., None]) + sol * m[..., None]
        # fiapos de barro entrando no escuro (a mistura que leva quilômetros)
        curl = smooth(0.55, 0.8, sw) * np.exp(-np.abs(dist) / 0.05) * (dist < 0)
        img += lin((120, 80, 44)) * (curl * 0.6)[..., None]
        foam = np.exp(-np.abs(dist) / 0.004) * (0.4 + 0.6 * t_sol)
        img += lin((230, 210, 180)) * (foam * 0.12)[..., None]
        for (x0, y0, ph, sz) in glints:
            x = ((x0 + p * (1 if y0 < 0.5 else 2)) % 1.0) * fr.W
            tw = max(0.0, math.sin(TAU * (p * 3 + ph))) ** 8
            stamp(img, x, (0.18 + y0 * 0.64) * fr.H, (0.5 + sz * 0.4) * fr.s, lin((255, 240, 210)), 0.7 * tw, sx=3.0, sy=0.6)
        img = img * (1 - land[..., None]) + canopy * land[..., None]
        img += lin((200, 170, 120)) * (shore * (1 - land) * 0.08)[..., None]
        return finish(img, fr, 0.2, threshold=0.6)
    return render


# ===========================================================================
# 4. LENÇÓIS AO LUAR
# ===========================================================================

@scene('lencois', frames=120, poster=0.0)
def lencois(fr):
    u, v = fr.u, fr.v
    sky = vgrad(fr, [(0, (6, 10, 30)), (0.4, (16, 28, 64)), (0.55, (40, 56, 100)), (1, (40, 56, 100))])
    mx, my = 2.45, 0.17
    d = np.sqrt((u - mx) ** 2 + (v - my) ** 2)
    sky += lin((170, 190, 255)) * (np.exp(-d / 0.4) * 0.25)[..., None]
    moon = smooth(0.052, 0.048, d)
    crater = fbm(u * 30, v * 30, 3, seed=11)
    moon_c = ramp(crater, [(0.3, (200, 205, 215)), (0.7, (250, 250, 245))]) * 1.3
    stars = stars_layer(fr, 220, 21, vmax=0.55)

    xs = np.linspace(0, 3, 240)
    dunes = []
    for i, (base, amp, freq, ph, shade) in enumerate([
            (0.55, 0.05, 2.2, 0.3, 0.55), (0.66, 0.06, 1.7, 2.0, 0.7), (0.78, 0.07, 1.3, 4.1, 0.85), (0.9, 0.06, 2.0, 1.2, 1.0)]):
        crest = base - amp * (np.sin(xs * freq + ph) * 0.7 + np.sin(xs * freq * 2.3 + ph * 2) * 0.3)
        pen = Pen(fr)
        pen.poly([(0, 1.01)] + list(zip(xs, crest)) + [(3, 1.01)])
        _, a = pen.done()
        cy = np.interp(u[0], xs, crest)[None, :]
        slope = np.gradient(np.interp(u[0], xs, crest))[None, :]
        lit = 0.55 + 0.45 * np.tanh(-slope * 160)                   # lado virado para a lua (direita)
        depth = np.clip((v - cy) / 0.12, 0, 1)
        col = ramp(np.clip(lit * (1 - 0.45 * depth), 0, 1) * shade,
                   [(0, (30, 40, 70)), (0.5, (120, 140, 180)), (1, (220, 228, 245))])
        dunes.append((a, col, cy))

    pools = Pen(fr)
    for (cx, cy, rx, ry) in ((0.7, 0.71, 0.32, 0.025), (1.9, 0.6, 0.25, 0.018), (2.45, 0.83, 0.3, 0.03)):
        pools.ellipse(cx, cy, rx, ry)
    _, pool_a = pools.done()
    pool_a = blur(pool_a, 0.8 * fr.s)

    def render(p):
        img = sky + stars(p)
        img = over(img, moon_c, moon)
        for i, (a, col, cy) in enumerate(dunes):
            img = over(img, col, a)
            if i == 1:
                wave = loop_fbm(u * 6, v * 80, p, dx=1.5, octaves=3, seed=5)
                water = ramp(v, [(0.5, (20, 50, 90)), (0.9, (16, 70, 100))]) * (0.8 + 0.4 * wave[..., None])
                streak = np.exp(-((u - mx) / 0.05) ** 2) * smooth(0.4, 0.75, wave)
                water += lin((220, 230, 255)) * streak[..., None] * 0.9
                img = over(img, water, pool_a)
            # areia voando das cristas, para a direita
            wisp = loop_fbm(u * 3, v * 40, p, dx=2.5, octaves=3, seed=20 + i)
            above = np.clip((cy - v) / 0.035, 0, 1)
            near = np.exp(-np.maximum(cy - v, 0) / 0.02) * (v < cy)
            img += lin((200, 210, 240)) * (near * smooth(0.55, 0.85, wisp) * 0.18 * (1 - above * 0.5))[..., None]
        return finish(img, fr, 0.25)
    return render


# ===========================================================================
# 5. FLORESTA DE VAGA-LUMES
# ===========================================================================

@scene('vagalumes', frames=96, poster=0.45)
def vagalumes(fr):
    u, v = fr.u, fr.v
    bg = vgrad(fr, [(0, (4, 12, 18)), (0.6, (8, 22, 24)), (1, (6, 14, 12))])
    rng = np.random.default_rng(5)
    layers = []
    for depth, n, col, wmin in ((0, 14, (22, 44, 46), 0.02), (1, 10, (12, 26, 28), 0.035), (2, 6, (3, 7, 8), 0.06)):
        pen = Pen(fr)
        for _ in range(n):
            x = rng.random() * 3.1 - 0.05
            w = wmin * (0.7 + 0.6 * rng.random())
            lean = (rng.random() - 0.5) * 0.06
            pen.poly([(x - w / 2, 1.02), (x + w / 2, 1.02), (x + lean + w * 0.35, -0.02), (x + lean - w * 0.35, -0.02)], col)
            tips = []
            for _ in range(int(rng.integers(0, 3))):
                y = 0.15 + rng.random() * 0.4
                branches(pen, x + lean * (1 - y), y, (rng.random() - 0.5) * 2.6, 0.08, w * 0.25, 2, rng, col, tips)
        if depth == 2:                                # samambaias no chão
            for _ in range(28):
                x = rng.random() * 3
                for k in range(5):
                    a = -1.2 + k * 0.6
                    pen.line([(x, 1.02), (x + math.sin(a) * 0.05, 0.97 - math.cos(a) * 0.02),
                              (x + math.sin(a) * 0.1, 0.95 + abs(math.sin(a)) * 0.03)], 0.006, col)
        layers.append(pen.done())
    flies = [tuple(rng.random(6)) for _ in range(170)]

    def render(p):
        img = bg.copy()
        fog = loop_fbm(u * 1.5, v * 4, p, dx=0.3, octaves=4, seed=2)
        for i, (c, a) in enumerate(layers):
            img = over(img, c, a)
            if i == 0:
                img += lin((40, 90, 90)) * (smooth(0.45, 0.8, fog) * 0.12 * smooth(0.3, 0.9, v))[..., None]
        # vaga-lumes: piscam em onda, da esquerda para a direita (como as espécies que sincronizam)
        for (x0, y0, ph, sz, a1, a2) in flies:
            wx = 0.02 * math.sin(TAU * (p + a1)) + 0.012 * math.sin(TAU * (2 * p + a2))
            wy = 0.015 * math.sin(TAU * (p + a2) + 1)
            x, y = x0 * 3 + wx, 0.3 + y0 * 0.65 + wy
            t = (2 * p - x * 0.34 + ph * 0.1) % 1.0
            blink = math.exp(-((t - 0.5) / 0.09) ** 2)
            near = sz > 0.9
            r = (1.2 + 0.8 * sz + (4 if near else 0)) * fr.s
            stamp(img, x * fr.H, y * fr.H, r, lin((200, 255, 90)), (2.6 if not near else 0.35) * blink + 0.1)
        return finish(img, fr, 0.5, radii=(3, 10, 30), threshold=0.25)
    return render


# ===========================================================================
# 6. MAR BIOLUMINESCENTE
# ===========================================================================

@scene('biolum', frames=96, poster=0.0)
def biolum(fr):
    u, v = fr.u, fr.v
    hz = 0.4
    sky = vgrad(fr, [(0, (3, 6, 18)), (hz, (12, 22, 44)), (hz + 0.001, (4, 10, 22)), (0.8, (2, 6, 14)), (1, (10, 14, 18))])
    stars = stars_layer(fr, 180, 31, vmax=hz - 0.02)
    K = 9
    grain = fbm(u * 70, v * 8, 2, seed=9)

    def render(p):
        img = sky + stars(p)
        sea = np.zeros_like(u)
        for k in range(K):
            z = (k + p) / K                                    # as ondas chegam na praia e somem
            q = z * K                                          # tudo depende de z: a onda k em p=1 é a k+1 em p=0
            y = hz + (1 - hz) * z ** 1.5
            amp = 0.003 + 0.028 * z
            crest = y + amp * np.sin(u * (7 - 4 * z) + q * 1.7) + amp * 0.4 * np.sin(u * 15 + q * 3)
            d = np.clip(v - crest, -0.2, 1)
            band = np.where(d >= 0, np.exp(-d / (0.003 + 0.035 * z)), np.exp(np.maximum(d, -0.2) / 0.0015))
            # a luz acende onde a onda quebra: manchas ao longo da crista que mudam enquanto ela chega
            br = fbm(u * (2.5 + q * 0.3) + q * 0.7, np.full_like(u, q * 0.9), 4, seed=3)
            br = smooth(0.42, 0.72, br) * (0.6 + 0.8 * grain)
            fade = smooth(0.0, 0.2, z) * (1 - smooth(0.85, 1.0, z))
            sea += band * br * fade * (0.5 + 1.8 * z)
        glow = np.clip(sea, 0, 2.2)
        img += ramp(glow / 2.2, [(0, (0, 30, 60)), (0.3, (10, 160, 240)), (0.7, (90, 240, 255)), (1, (220, 255, 255))]) * \
            glow[..., None] * 0.8
        # a água entre as ondas guarda um pouco do brilho
        img += lin((0, 60, 90)) * (blur(glow, 10 * fr.s) * 0.25)[..., None]
        return finish(img, fr, 0.5, radii=(3, 12, 36), threshold=0.3)
    return render


# ===========================================================================
# 7. BIBLIOTECA FLUTUANTE
# ===========================================================================

@scene('biblioteca', frames=120, poster=0.2)
def biblioteca(fr):
    u, v = fr.u, fr.v
    rng = np.random.default_rng(12)
    bg = vgrad(fr, [(0, (16, 9, 6)), (1, (30, 18, 10))])
    pen = Pen(fr)
    shelves = (0.06, 0.34, 0.62, 0.9)
    spines = [(120, 40, 36), (60, 80, 52), (150, 110, 60), (70, 50, 90), (40, 60, 90), (130, 70, 40), (170, 150, 110)]
    for top, bot in zip(shelves[:-1], shelves[1:]):
        x = 0.0
        while x < 3.05:
            w = 0.018 + rng.random() * 0.03
            h = (bot - top - 0.03) * (0.72 + rng.random() * 0.26)
            c = spines[int(rng.integers(len(spines)))]
            c = tuple(int(k * (0.6 + 0.5 * rng.random())) for k in c)
            if rng.random() < 0.08:                    # livro deitado / tombado
                pen.poly([(x, bot - 0.012), (x + w * 3, bot - 0.012), (x + w * 3, bot - 0.012 - w), (x, bot - 0.012 - w)], c)
                x += w * 3 + 0.004
                continue
            pen.poly([(x, bot - 0.012), (x + w, bot - 0.012), (x + w, bot - 0.012 - h), (x, bot - 0.012 - h)], c)
            # filetes dourados na lombada
            pen.line([(x + 0.003, bot - 0.012 - h * 0.85), (x + w - 0.003, bot - 0.012 - h * 0.85)], 0.002, (200, 160, 80))
            x += w + 0.002
        pen.poly([(0, bot - 0.012), (3, bot - 0.012), (3, bot + 0.01), (0, bot + 0.01)], (50, 28, 16))
    books_c, books_a = pen.done()
    books_c = blur(books_c * books_a[..., None], 1.3 * fr.s)
    cx, cy = 0.42, 0.74                                  # a vela
    d = np.sqrt((u - cx) ** 2 + ((v - cy) * 1.3) ** 2)
    candle_light = 0.12 + 1.1 * np.exp(-d / 0.55)
    pen = Pen(fr)
    pen.poly([(cx - 0.022, 1.02), (cx + 0.022, 1.02), (cx + 0.022, cy + 0.03), (cx - 0.022, cy + 0.03)], (235, 220, 190))
    pen.ellipse(cx, cy + 0.03, 0.022, 0.006, (250, 240, 220))
    candle_c, candle_a = pen.done()
    pages = [dict(x=rng.random() * 2.4 + 0.45, y=0.2 + rng.random() * 0.6, ax=0.05 + rng.random() * 0.12,
                  ay=0.03 + rng.random() * 0.06, fx=int(rng.integers(1, 3)), ph=rng.random(), rot=rng.random(),
                  spin=int(rng.choice([-1, 1])), size=0.05 + rng.random() * 0.035) for _ in range(13)]
    motes = [tuple(rng.random(5)) for _ in range(70)]

    def render(p):
        fl = 1 + 0.06 * math.sin(TAU * 5 * p) + 0.04 * math.sin(TAU * 9 * p + 1)     # a chama tremula
        img = bg * candle_light[..., None] * fl + books_c * (candle_light * fl)[..., None] * 1.1
        img = img * (1 - books_a[..., None] * 0.0)
        img = over(img, candle_c * (0.9 * fl), candle_a)
        # chama
        fd = np.sqrt(((u - cx) / 0.011) ** 2 + ((v - (cy - 0.005)) / 0.03) ** 2)
        flame = np.exp(-fd ** 2 * 1.2) * fl
        img += lin((255, 190, 90)) * (flame * 3.0)[..., None]
        img += lin((255, 150, 60)) * (np.exp(-d / 0.08) * 0.5 * fl)[..., None]
        # páginas voando: giram em 3D (a largura encolhe com o cosseno), com linhas de texto
        pen = Pen(fr)
        for pg in pages:
            t = TAU * (p * pg['fx'] + pg['ph'])
            x = pg['x'] + pg['ax'] * math.sin(t)
            y = pg['y'] + pg['ay'] * math.sin(2 * t + 1)
            flip = math.cos(TAU * (p * pg['spin'] + pg['rot']))
            tilt = 0.4 * math.sin(t + pg['rot'] * 6)
            hw, hh = pg['size'] * 0.75 * max(abs(flip), 0.06), pg['size']
            c, sn = math.cos(tilt), math.sin(tilt)
            R = lambda a, b: (x + a * c - b * sn, y + a * sn + b * c)
            lit = 0.55 + 0.45 * abs(flip)
            dl = math.hypot(x - cx, (y - cy) * 1.3)
            warm = min(1.0, 0.5 + 0.8 * math.exp(-dl / 0.6))
            col = tuple(int(k * lit * warm) for k in (250, 236, 205))
            pen.poly([R(-hw, -hh), R(hw, -hh), R(hw, hh), R(-hw, hh)], col)
            if abs(flip) > 0.3:
                for j in range(6):
                    yy = -hh * 0.7 + j * hh * 0.26
                    pen.line([R(-hw * 0.7, yy), R(hw * (0.7 if j % 3 else 0.3), yy)], 0.0016,
                             tuple(int(k * lit * warm) for k in (150, 120, 90)))
        pc, pa = pen.done()
        img = over(img, pc * 1.2, pa)
        for (x0, y0, ph, sz, k) in motes:
            x = (cx + (x0 - 0.5) * 1.4 + 0.03 * math.sin(TAU * (p + ph))) * fr.H
            y = ((y0 - p) % 1.0) * fr.H
            dl = math.hypot(x / fr.H - cx, (y / fr.H - cy) * 1.3)
            stamp(img, x, y, (0.6 + sz * 0.8) * fr.s, lin((255, 210, 150)), 0.9 * math.exp(-dl / 0.4))
        return finish(img, fr, 0.35, threshold=0.55)
    return render


# ===========================================================================
# 8. JARDIM DE CRISTAL
# ===========================================================================

@scene('cristal', frames=96, poster=0.35)
def cristal(fr):
    u, v = fr.u, fr.v
    rng = np.random.default_rng(14)
    bg = vgrad(fr, [(0, (6, 4, 22)), (0.6, (16, 10, 42)), (1, (24, 12, 48))])
    mist = fbm(u * 1.5, v * 3, 4, seed=4)
    bg += lin((90, 60, 160)) * (smooth(0.45, 0.8, mist) * 0.12)[..., None]
    crystals = []
    for cxs, n, spread in ((0.55, 7, 0.35), (1.5, 9, 0.45), (2.5, 7, 0.35)):
        for _ in range(n):
            x = cxs + (rng.random() - 0.5) * spread * 2
            h = 0.25 + rng.random() * 0.5 * (1 - abs(x - cxs) / (spread * 1.5))
            w = 0.03 + rng.random() * 0.035
            a = (x - cxs) * 0.9 + (rng.random() - 0.5) * 0.3
            hue = rng.random()
            crystals.append((x, h, w, a, hue))
    crystals.sort(key=lambda c: -c[1])                  # altos atrás
    tips = []
    faces = []
    for (x, h, w, a, hue) in crystals:
        base = 1.04
        ca, sa = math.cos(a), math.sin(a)
        P = lambda dx, dy: (x + dx * ca + dy * sa, base + dx * sa - dy * ca)   # dy para cima ao longo do eixo
        L, M, R = P(-w, 0), P(0.15 * w, 0), P(w, 0)
        Lt, Mt, Rt = P(-w, h), P(0.15 * w, h * 1.02), P(w, h)
        tip = P(-0.1 * w, h + w * 1.8)
        tips.append(tip)
        col = [(120, 200, 255), (190, 140, 255), (140, 255, 230)][int(hue * 3) % 3]
        faces.append(([L, M, Mt, Lt], col, 0.55, (x, h, a)))
        faces.append(([M, R, Rt, Mt], col, 0.85, (x, h, a)))
        faces.append(([Lt, Mt, tip], col, 1.0, (x, h, a)))
        faces.append(([Mt, Rt, tip], col, 0.7, (x, h, a)))
    # cada face guarda sua máscara; o brilho que corre por elas é calculado por quadro
    face_masks = []
    for pts, col, shade, meta in faces:
        face_masks.append((mask_poly(fr, pts), lin(col), shade))
    rng2 = np.random.default_rng(3)
    twinkles = [(tx, ty, rng2.random(), rng2.random()) for (tx, ty) in tips]
    grad_v = smooth(1.0, 0.3, v)

    def render(p):
        img = bg.copy()
        sweep = -0.6 + 4.2 * p                              # faixa de luz que atravessa da esquerda para a direita
        band = np.exp(-((u - sweep - (1 - v) * 0.5) / 0.12) ** 2)
        for (m, col, shade) in face_masks:
            inner = col * (0.08 + 0.25 * shade * grad_v)[..., None] + col * (band * shade * 0.9)[..., None]
            img = img * (1 - m[..., None] * 0.85) + inner * m[..., None]
        # leque de arco-íris saindo do cristal central, pulsando
        ang = np.arctan2(u - 1.5, 0.55 - v)
        r = np.hypot(u - 1.5, v - 0.55)
        for a0, k in ((-0.9, 0), (0.75, 1)):
            t = (ang - a0) / 0.22
            fan = np.exp(-t ** 2 * 2) * smooth(0.05, 0.25, r) * np.exp(-r / 0.9)
            hue = np.clip(t * 0.5 + 0.5, 0, 1)
            pulse = 0.5 + 0.5 * math.sin(TAU * (p + k * 0.5))
            col = ramp(hue, [(0, (255, 60, 60)), (0.2, (255, 170, 40)), (0.4, (240, 255, 60)), (0.6, (60, 255, 120)),
                             (0.8, (60, 140, 255)), (1, (180, 70, 255))])
            img += col * (fan * 0.22 * pulse)[..., None]
        for (tx, ty, ph, sz) in twinkles:
            tw = max(0.0, math.sin(TAU * (p * 2 + ph))) ** 4
            sparkle(img, tx * fr.H, ty * fr.H, (3 + 3 * sz) * fr.s, lin((230, 240, 255)), 1.6 * tw)
        return finish(img, fr, 0.35, threshold=0.45)
    return render


# ===========================================================================
# 9. GALÁXIA ESPIRAL
# ===========================================================================

@scene('galaxia', frames=120, poster=0.0)
def galaxia(fr):
    u, v = fr.u, fr.v
    bg = vgrad(fr, [(0, (2, 3, 10)), (1, (4, 4, 14))])
    stars = stars_layer(fr, 300, 41, size=(0.4, 1.2))
    cx, cy, tilt, rot0 = 1.5, 0.5, 0.42, 0.35
    dx, dy = u - cx, v - cy
    c0, s0 = math.cos(rot0), math.sin(rot0)
    gx = (dx * c0 + dy * s0)
    gy = (-dx * s0 + dy * c0) / tilt
    r = np.sqrt(gx ** 2 + gy ** 2) + 1e-4
    th = np.arctan2(gy, gx)
    core = np.exp(-r / 0.035) * 3 + np.exp(-r / 0.12) * 0.8
    rng = np.random.default_rng(6)
    knots = [(0.08 + rng.random() * 0.4, rng.random() * TAU, rng.random()) for _ in range(70)]

    def galaxy(rot):
        arm = np.cos(2 * (th - np.log(r / 0.04) / 0.38 - rot))
        arms = ((arm + 1) / 2) ** 2.5 * np.exp(-r / 0.22) * smooth(0.02, 0.07, r)
        # textura que gira junto (coordenadas do disco já giradas)
        cr, sr = math.cos(rot), math.sin(rot)
        tx, ty = gx * cr + gy * sr, -gx * sr + gy * cr
        dust = fbm(tx * 14 + 5, ty * 14 + 5, 5, seed=2)
        lanes = smooth(0.55, 0.75, dust) * smooth(0.04, 0.12, r) * np.exp(-r / 0.4)
        out = ramp(r, [(0, (255, 236, 200)), (0.1, (255, 220, 180)), (0.25, (170, 190, 255)), (0.5, (120, 150, 255))]) * \
            (arms * (0.6 + 0.8 * dust) * 1.6)[..., None]
        out *= (1 - lanes * 0.7)[..., None]
        return out, rot

    def render(p):
        img = bg + stars(p)
        # gira 20° por loop; os dois ramos (girado e "girado de volta") se misturam para emendar
        g0, _ = galaxy(0.35 * p)
        g1, _ = galaxy(0.35 * (p - 1))
        img += g0 * (1 - p) + g1 * p
        img += ramp(r, [(0, (255, 245, 225)), (0.12, (255, 210, 160))]) * core[..., None]
        for (kr, ka, ph) in knots:
            for w, ang in ((1 - p, ka + 0.35 * p), (p, ka + 0.35 * (p - 1))):
                a = ang + np.log(kr / 0.04) / 0.38 * 0 
                gxk, gyk = kr * math.cos(a), kr * math.sin(a)
                arm = math.cos(2 * (a - math.log(kr / 0.04) / 0.38 - 0.35 * (p if w == 1 - p else p - 1)))
                if arm < 0.4:
                    continue
                X = cx + gxk * c0 - gyk * tilt * s0
                Y = cy + gxk * s0 + gyk * tilt * c0
                stamp(img, X * fr.H, Y * fr.H, 1.3 * fr.s, lin((255, 120, 190)), 1.4 * w * arm)
        return finish(img, fr, 0.4, threshold=0.4)
    return render


# ===========================================================================
# 10. HORIZONTE DE EVENTOS
# ===========================================================================

@scene('horizonte', frames=96, poster=0.0)
def horizonte(fr):
    u, v = fr.u, fr.v
    bg = vgrad(fr, [(0, (2, 2, 6)), (1, (4, 3, 8))])
    stars = stars_layer(fr, 240, 51, size=(0.4, 1.1))
    cx, cy, rs = 1.5, 0.5, 0.12
    dx, dy = u - cx, v - cy
    rho = np.sqrt(dx ** 2 + dy ** 2)
    phi = np.arctan2(dy, dx)
    # disco inclinado (coordenadas no plano do disco)
    flat = 0.16
    X, Y = dx, dy / flat
    rd = np.sqrt(X ** 2 + Y ** 2)
    td = np.arctan2(Y, X)
    disk_env = smooth(0.17, 0.22, rd) * (1 - smooth(0.42, 0.72, rd))
    front = (Y > 0)                                        # metade da frente passa na frente da sombra
    shadow = smooth(rs * 1.02, rs * 0.97, rho)
    doppler = 1 + 0.6 * (-X / (rd + 1e-4))
    tint = np.stack([np.ones_like(X), 0.75 + 0.25 * np.clip(doppler - 0.4, 0, 1), 0.6 + 0.4 * np.clip(doppler - 0.4, 0, 1)], -1)                # o lado que vem na nossa direção brilha mais
    # anel "por cima" (a parte de trás do disco, entortada pela gravidade)
    ring_r = rs * 1.32
    lensed_env = np.exp(-((rho - ring_r) / (rs * 0.16)) ** 2) * (0.35 + 0.65 * smooth(0.3, -0.9, np.sin(phi)))
    photon = np.exp(-((rho - rs * 1.03) / (rs * 0.012)) ** 2)
    NT = 64

    def tex(theta, rr, p, speed):
        t = (theta / TAU) * NT + p * NT * speed
        return fbm(t, rr * 40, 4, seed=3, px=NT)

    def render(p):
        img = bg + stars(p) * (smooth(rs * 1.5, rs * 3, rho))[..., None]
        # o disco gira uma volta por loop (por dentro, duas)
        speed_in = 2
        t_out = tex(td, rd, p, 1)
        t_in = tex(td, rd, p, speed_in)
        mix = smooth(0.35, 0.25, rd)
        streak = t_out * (1 - mix) + t_in * mix
        heat = ramp(np.clip(1.1 - rd, 0, 1), [(0, (120, 30, 10)), (0.4, (255, 110, 40)), (0.7, (255, 200, 120)), (1, (255, 245, 225))])
        disk = heat * tint * (disk_env * (0.35 + 1.1 * smooth(0.3, 0.8, streak)) * doppler * 0.95)[..., None]
        lens_t = tex(phi, rho * 3, p, 1)
        lensed = heat[..., :] * 0 + ramp(lens_t, [(0, (180, 70, 20)), (1, (255, 220, 170))]) * \
            (lensed_env * (0.5 + 0.9 * lens_t) * 1.6)[..., None]
        img += lensed
        img += lin((255, 225, 190)) * (photon * 0.9)[..., None]
        back = disk * (~front)[..., None]
        img += back * (1 - shadow)[..., None]
        img *= (1 - shadow)[..., None]
        img += disk * front[..., None]
        return finish(img, fr, 0.5, radii=(4, 16, 48), threshold=0.4)
    return render


# ===========================================================================
# 11. CHUVA DE NEON
# ===========================================================================

@scene('neon', frames=96, poster=0.0)
def neon(fr):
    u, v = fr.u, fr.v
    rng = np.random.default_rng(17)
    city = np.zeros((fr.H, fr.W, 3), F)
    palette = [(255, 40, 160), (40, 220, 255), (255, 170, 40), (170, 70, 255), (255, 70, 90)]
    lights = []
    for _ in range(70):
        x, y, s = rng.random() * 3, 0.15 + rng.random() * 0.8, rng.random()
        col = lin(palette[int(rng.integers(len(palette)))])
        lights.append((x, y, s, col, rng.random(), int(rng.integers(1, 3))))
    signs = Pen(fr)                                         # letreiros desfocados
    for _ in range(9):
        x, y = rng.random() * 3, 0.1 + rng.random() * 0.6
        col = palette[int(rng.integers(len(palette)))]
        if rng.random() < 0.5:
            signs.poly([(x, y), (x + 0.025, y), (x + 0.025, y + 0.25 + rng.random() * 0.2), (x, y + 0.25)], col)
        else:
            signs.poly([(x, y), (x + 0.2 + rng.random() * 0.2, y), (x + 0.2, y + 0.03), (x, y + 0.03)], col)
    sc, sa = signs.done()
    sign_glow = blur(sc * sa[..., None], 9 * fr.s) * 1.6 + blur(sc * sa[..., None], 18 * fr.s) * 1.5
    flick = np.random.default_rng(5).random(96) > 0.12
    drops = [tuple(rng.random(4)) for _ in range(100)]
    runners = [tuple(rng.random(4)) for _ in range(7)]
    streaks = [tuple(rng.random(4)) for _ in range(160)]

    def render(p):
        img = vgrad(fr, [(0, (8, 4, 20)), (1, (14, 6, 26))])
        city_l = np.zeros_like(img)
        for (x, y, s, col, ph, k) in lights:
            pulse = 0.7 + 0.3 * math.sin(TAU * (p * k + ph))
            stamp(city_l, x * fr.H, y * fr.H, (6 + 16 * s) * fr.s, col, 0.25 * pulse)
        img += city_l + sign_glow * (1.0 if flick[int(p * 96) % 96] else 0.45)
        # chuva lá fora (finos riscos diagonais, três voltas por loop)
        for (x0, y0, sz, ph) in streaks:
            y = ((y0 + p * 3) % 1.2 - 0.1)
            x = (x0 * 3.2 - 0.1 - y * 0.12)
            stamp(img, x * fr.H, y * fr.H, 0.5 * fr.s, lin((180, 190, 230)), 0.25, sx=0.6, sy=14, ang=0.12)
        # vidro: gotas paradas (pequenas lentes) e algumas escorrendo com rastro
        bgs = blur(img, 3 * fr.s)
        for (x0, y0, sz, ph) in drops:
            X, Y = x0 * fr.W, y0 * fr.H
            r = (3.0 + 5.0 * sz ** 2) * fr.s
            sx, sy = int(min(fr.W - 1, max(0, fr.W - X))), int(min(fr.H - 1, max(0, fr.H - Y)))
            col = bgs[sy, sx] * 1.3 + 0.01                  # a gota mostra a cidade de cabeça para baixo
            stamp(img, X, Y + r * 0.2, r * 1.1, -img[int(min(fr.H - 1, Y)), int(min(fr.W - 1, X))] * 0.5, 0.8)   # borda escura
            stamp(img, X, Y, r * 0.8, col, 0.9)
            stamp(img, X - r * 0.3, Y - r * 0.35, r * 0.22, lin((255, 255, 255)), 0.18)
        for (x0, ph, sz, wob) in runners:
            f = (p + ph) % 1.0
            Y = (f * 1.2 - 0.1) * fr.H
            X = (x0 * 3) * fr.H + 6 * fr.s * math.sin(TAU * (f * 2 + wob))
            r = (3 + 2 * sz) * fr.s
            for t in range(10):                               # rastro limpo
                stamp(img, X, Y - t * r * 1.6, r * 0.45, lin((90, 110, 160)), 0.06 * (1 - t / 10))
            sx, sy = int(min(fr.W - 1, max(0, fr.W - X))), int(min(fr.H - 1, max(0, fr.H - Y)))
            stamp(img, X, Y, r, bgs[sy, sx] * 2 + 0.03, 1.0)
            stamp(img, X - r * 0.3, Y - r * 0.4, r * 0.3, lin((255, 255, 255)), 0.5)
        return finish(img, fr, 0.4, threshold=0.4)
    return render


# ===========================================================================
# 12. GRADE SYNTHWAVE
# ===========================================================================

@scene('synthwave', frames=96, poster=0.0)
def synthwave(fr):
    u, v = fr.u, fr.v
    hz = 0.62
    sky = vgrad(fr, [(0, (10, 4, 30)), (0.35, (50, 10, 80)), (hz, (255, 70, 150)), (hz + 0.001, (10, 2, 22)), (1, (24, 4, 40))])
    stars = stars_layer(fr, 120, 61, vmax=0.4)
    sx, sy, sr = 1.5, 0.5, 0.26
    ds = np.hypot(u - sx, v - sy)
    sun_c = ramp((v - (sy - sr)) / (2 * sr), [(0, (255, 236, 110)), (0.45, (255, 150, 80)), (1, (255, 40, 150))])
    sun_in = smooth(sr + 0.002, sr - 0.002, ds) * (v < hz)
    pen = Pen(fr)                                         # montanhas nas laterais
    for side in (-1, 1):
        base = 1.5 + side * 0.55
        pts = [(base, hz)]
        x = base
        rng = np.random.default_rng(8 if side < 0 else 9)
        while 0 <= x <= 3:
            x += side * (0.06 + rng.random() * 0.12)
            pts.append((x, hz - 0.03 - rng.random() * 0.13 * min(1, abs(x - base) * 2)))
        pts += [(3.2 if side > 0 else -0.2, hz)]
        pen.poly(pts, (30, 6, 50))
    mnt_c, mnt_a = pen.done()
    edge = np.clip(mnt_a - blur(mnt_a, 1.2 * fr.s), 0, 1) * 3
    f = 0.12
    below = v > hz + 0.002
    z = f / np.maximum(v - hz, 1e-3)
    xw = (u - 1.5) * z / f
    pix = 1.0 / fr.H
    dzdv = f / np.maximum(v - hz, 1e-3) ** 2 * pix          # quanto z anda por pixel
    dxdu = z / f * pix

    def render(p):
        img = sky + stars(p)
        # faixas que cortam o sol, subindo devagar
        cut = ((v - sy) / 0.045 + p) % 1.0
        gap = np.clip((v - sy) / sr, 0, 1) * 0.6
        bars = smooth(gap - 0.02, gap + 0.02, cut) * (v > sy) + (v <= sy)
        img = over(img, sun_c * 1.4, sun_in * bars)
        img += lin((255, 80, 170)) * (np.exp(-np.maximum(ds - sr, 0) / 0.12) * 0.35 * (v < hz))[..., None]
        img = over(img, mnt_c, mnt_a)
        img += lin((255, 60, 200)) * (edge * 0.6)[..., None]
        # grade: a câmera anda uma casa por loop
        zz = z / 0.5 + p
        lz = np.abs(zz - np.round(zz)) * 0.5 / np.maximum(dzdv, 1e-6)
        lx = np.abs(xw / 0.5 - np.round(xw / 0.5)) * 0.5 / np.maximum(dxdu, 1e-6)
        hl = np.exp(-(lz / 1.1) ** 2)
        vl = np.exp(-(lx / 1.1) ** 2)
        fog = smooth(0.015, 0.2, v - hz)
        grid = np.maximum(hl, vl) * below * fog
        img += lin((255, 50, 210)) * (grid * 1.4)[..., None] + lin((90, 40, 255)) * (blur(grid, 4 * fr.s) * 0.8)[..., None]
        img += lin((255, 90, 200)) * (np.exp(-np.abs(v - hz) / 0.006) * 0.7)[..., None]
        # linhas de varredura, bem de leve
        img *= (0.94 + 0.06 * np.sin(v * fr.H * math.pi * 0.5) ** 2)[..., None]
        return finish(img, fr, 0.45, threshold=0.45)
    return render


# ===========================================================================
# 13. CÉU DE RÉVEILLON (sazonal)
# ===========================================================================

@scene('reveillon', frames=120, poster=0.32)
def reveillon(fr):
    u, v = fr.u, fr.v
    hz = 0.72
    sky = vgrad(fr, [(0, (4, 4, 16)), (0.5, (10, 12, 34)), (hz, (24, 26, 60))])
    stars = stars_layer(fr, 120, 71, vmax=0.6, size=(0.4, 1.0))
    rng = np.random.default_rng(23)
    pen = Pen(fr)                                       # morros e a orla com luzinhas
    xs = np.linspace(0, 3, 160)
    left = hz - 0.2 * np.exp(-((xs - 0.15) / 0.22) ** 2) - 0.09 * np.exp(-((xs - 0.5) / 0.15) ** 2)
    right = hz - 0.14 * np.exp(-((xs - 2.85) / 0.25) ** 2)
    top = np.minimum(left, right) - 0.012
    pen.poly([(0, hz + 0.02)] + list(zip(xs, top)) + [(3, hz + 0.02)], (8, 10, 22))
    land_c, land_a = pen.done()
    town = np.zeros((fr.H, fr.W, 3), F)
    for _ in range(260):
        x = rng.random() * 3
        y = hz - 0.004 - rng.random() * 0.016
        col = lin([(255, 210, 140), (255, 240, 220), (255, 180, 90)][int(rng.integers(3))])
        stamp(town, x * fr.H, y * fr.H, 0.7 * fr.s, col, 0.4 + rng.random())
    palette = [(255, 220, 120), (255, 80, 120), (120, 200, 255), (200, 120, 255), (140, 255, 160), (255, 255, 255)]
    bursts = []
    for i in range(9):
        t0 = (i / 9 + rng.random() * 0.05) % 1.0
        cx, cy = 0.25 + rng.random() * 2.5, 0.12 + rng.random() * 0.3
        col = lin(palette[int(rng.integers(len(palette)))])
        col2 = lin(palette[int(rng.integers(len(palette)))])
        n = 110
        dirs = []
        for _ in range(n):
            a, w = rng.random() * TAU, rng.random() * 2 - 1
            rr = math.sqrt(1 - w * w)                  # direção numa esfera, vista de frente
            dirs.append((math.cos(a) * rr, math.sin(a) * rr, 0.9 + 0.2 * rng.random()))
        bursts.append((t0, cx, cy, 0.1 + rng.random() * 0.08, col, col2, dirs, rng.random() < 0.4))

    def sky_at(p):
        img = sky + stars(p)
        for (t0, cx, cy, R, col, col2, dirs, willow) in bursts:
            launch = 0.08
            tt = (p - t0) % 1.0
            if tt < launch:                             # o foguete subindo
                k = tt / launch
                y = hz - (hz - cy) * (1 - (1 - k) ** 2)
                stamp(img, cx * fr.H, y * fr.H, 0.9 * fr.s, lin((255, 200, 140)), 1.6)
                for j in range(1, 6):
                    stamp(img, cx * fr.H, (y + j * 0.012) * fr.H, 0.7 * fr.s, lin((255, 160, 90)), 0.5 * (1 - j / 6))
                continue
            tau = (tt - launch) / 0.42
            if tau >= 1:
                continue
            if tau < 0.06:
                stamp(img, cx * fr.H, cy * fr.H, 18 * fr.s, col, 1.2 * (1 - tau / 0.06))
            fade = (1 - tau) ** 1.6
            for (dx, dy, sp) in dirs:
                for j, lag in enumerate((0, 0.012, 0.024)):
                    t = max(tau - lag, 0)
                    reach = R * sp * (1 - math.exp(-t * 6)) / (1 - math.exp(-6))
                    fall = (0.16 if willow else 0.07) * t * t
                    x = cx + dx * reach
                    y = cy + dy * reach * 0.95 + fall
                    c = col if tau < 0.5 else col * (1 - (tau - 0.5) * 2) + col2 * ((tau - 0.5) * 2)
                    sp_tw = 1.0 if tau < 0.6 else (0.4 + 0.6 * (math.sin(TAU * (tau * 14 + dx * 3)) > 0))
                    stamp(img, x * fr.H, y * fr.H, (1.1 - j * 0.2) * fr.s, c, 1.9 * fade * sp_tw * (1 - j * 0.3))
            img += col * (np.exp(-((u - cx) ** 2 + (v - cy) ** 2) / 0.08) * 0.05 * fade)[..., None]
        return img

    rows = np.arange(fr.H)
    mirror = np.clip((2 * hz * fr.H - rows).astype(int), 0, fr.H - 1)

    def render(p):
        img = sky_at(p)
        img = over(img, land_c, land_a)
        img += town
        # o mar espelha o céu, com ondinhas
        sea_rows = rows > hz * fr.H
        out = img.copy()
        ripple = (3 * fr.s * np.sin(rows[:, None] * 0.9 + TAU * p * 2 + u * 6)).astype(int)
        cols = np.clip(np.arange(fr.W)[None, :] + ripple, 0, fr.W - 1)
        ref = img[mirror[:, None], cols]
        depth = np.clip((rows - hz * fr.H) / (fr.H * (1 - hz)), 0, 1)[:, None, None]
        sea = ref * (0.45 - 0.25 * depth) + lin((6, 10, 26)) * 0.6
        out[sea_rows] = sea[sea_rows]
        return finish(out, fr, 0.45, threshold=0.35)
    return render


# ===========================================================================
# 14. NOITE DE SÃO JOÃO (sazonal)
# ===========================================================================

@scene('saojoao', frames=96, poster=0.0)
def saojoao(fr):
    u, v = fr.u, fr.v
    sky = vgrad(fr, [(0, (8, 8, 30)), (0.6, (34, 20, 60)), (1, (60, 28, 40))])
    stars = stars_layer(fr, 160, 81, vmax=0.7)
    rng = np.random.default_rng(31)
    fx, fy = 1.5, 0.93                                  # a fogueira
    pen = Pen(fr)
    pen.poly([(0, 1.02), (0, 0.9)] + [(x, 0.9 + 0.012 * math.sin(x * 3)) for x in np.linspace(0, 3, 40)] + [(3, 1.02)], (24, 14, 18))
    for a in (-0.5, 0.5, -0.2, 0.25):                     # lenha cruzada
        pen.line([(fx - math.sin(a) * 0.12, 1.0), (fx + math.sin(a) * 0.03, 0.86)], 0.014, (40, 22, 16))
    ground_c, ground_a = pen.done()
    flag_cols = [(230, 50, 60), (250, 200, 40), (40, 120, 230), (60, 180, 90), (250, 130, 40), (240, 100, 170), (245, 245, 240)]
    strings = []
    for (x0, x1, y0, sag) in ((-0.1, 1.6, 0.05, 0.16), (1.3, 3.1, 0.03, 0.18), (0.4, 2.6, -0.02, 0.24)):
        n = int((x1 - x0) / 0.055)
        flags = [(k / n, flag_cols[int(rng.integers(len(flag_cols)))], rng.random()) for k in range(n + 1)]
        strings.append((x0, x1, y0, sag, flags))
    d_fire = np.sqrt(((u - fx) / 1.3) ** 2 + (v - fy) ** 2)
    sparks = [tuple(rng.random(5)) for _ in range(70)]

    def render(p):
        fl = 1 + 0.08 * math.sin(TAU * 6 * p) + 0.05 * math.sin(TAU * 11 * p + 2)
        img = sky + stars(p)
        img += lin((255, 120, 40)) * (np.exp(-d_fire / 0.35) * 0.35 * fl)[..., None]
        # bandeirinhas balançando no vento
        pen = Pen(fr)
        for (x0, x1, y0, sag, flags) in strings:
            sway = 0.006 * math.sin(TAU * p + x0)
            pts = [(x0 + (x1 - x0) * t, y0 + sag * 4 * t * (1 - t) + sway * math.sin(math.pi * t)) for t in np.linspace(0, 1, 40)]
            pen.line(pts, 0.002, (90, 70, 60))
            for (t, col, ph) in flags:
                x = x0 + (x1 - x0) * t
                y = y0 + sag * 4 * t * (1 - t) + sway * math.sin(math.pi * t)
                sw = 0.25 * math.sin(TAU * (p + ph) + x * 2)
                L = 0.05
                tipx, tipy = x + math.sin(sw) * L, y + math.cos(sw) * L
                dl = math.hypot(x - fx, (y - fy) * 1.0)
                warm = 0.35 + 0.65 * math.exp(-dl / 1.1)
                c = tuple(int(min(255, k * warm * fl)) for k in col)
                pen.poly([(x - 0.019, y), (x + 0.019, y), (tipx + 0.0, tipy), (tipx, tipy - 0.012)], c)
        fc, fa = pen.done()
        img = over(img, fc, fa)
        # chamas: ruído que sobe, cortado pela forma de gota
        n = loop_fbm(u * 7, v * 4, p, dy=-2.0, octaves=4, seed=5)
        shape = np.exp(-(((u - fx) / np.maximum(0.13 * (1.25 - (fy - v) * 2.2), 0.01)) ** 2)) * smooth(0.98, 0.9, v) * smooth(0.5, 0.82, v)
        flame = np.clip(shape * (n * 1.6 - 0.35) * 2, 0, None)
        img = over(img, ground_c, ground_a)
        img += ramp(np.clip(flame, 0, 1), [(0, (120, 20, 0)), (0.4, (255, 90, 10)), (0.75, (255, 180, 60)), (1, (255, 240, 180))]) * \
            (np.clip(flame, 0, 1.5) * 2.3)[..., None]
        for (x0, y0, ph, sz, k) in sparks:
            f = (y0 + p * (1 + int(k * 2))) % 1.0
            x = fx + (x0 - 0.5) * 0.25 + 0.06 * math.sin(TAU * (f * 2 + ph)) + f * 0.1 * (x0 - 0.5) * 4
            y = fy - 0.05 - f * 0.8
            stamp(img, x * fr.H, y * fr.H, (0.7 + sz * 0.6) * fr.s, lin((255, 170, 60)), 2.4 * (1 - f) ** 1.5)
        return finish(img, fr, 0.4, threshold=0.45)
    return render


# ===========================================================================
# 15. NÉVOA DE HALLOWEEN (sazonal)
# ===========================================================================

@scene('halloween', frames=96, poster=0.0)
def halloween(fr):
    u, v = fr.u, fr.v
    sky = vgrad(fr, [(0, (10, 4, 22)), (0.6, (40, 14, 54)), (1, (60, 20, 50))])
    stars = stars_layer(fr, 90, 91, vmax=0.6)
    mx, my, mr = 2.35, 0.3, 0.13
    dm = np.hypot(u - mx, v - my)
    craters = fbm(u * 18, v * 18, 4, seed=13)
    moon_c = ramp(craters, [(0.3, (230, 150, 70)), (0.6, (255, 200, 120)), (1, (255, 230, 170))]) * 1.2
    moon_a = smooth(mr + 0.002, mr - 0.002, dm)
    halo = np.exp(-np.maximum(dm - mr, 0) / 0.18) * 0.3
    rng = np.random.default_rng(41)
    pen = Pen(fr)
    xs = np.linspace(0, 3, 120)
    hill = 0.86 - 0.05 * np.sin(xs * 1.8 + 0.5) - 0.03 * np.sin(xs * 4.4)
    pen.poly([(0, 1.02)] + list(zip(xs, hill)) + [(3, 1.02)], (10, 4, 14))
    for (tx, sc) in ((0.3, 1.0), (1.05, 0.7), (2.85, 0.9)):
        base = float(np.interp(tx, xs, hill)) + 0.02
        pen.poly([(tx - 0.03 * sc, base), (tx + 0.03 * sc, base), (tx + 0.01 * sc, base - 0.32 * sc), (tx - 0.012 * sc, base - 0.32 * sc)], (10, 4, 14))
        tips = []
        for a in (-1.0, -0.4, 0.3, 0.9):
            branches(pen, tx, base - 0.3 * sc, a, 0.13 * sc, 0.012 * sc, 4, rng, (10, 4, 14), tips, bend=1.4, spread=0.75, shrink=0.66)
    for gx in (0.75, 0.85, 1.6, 1.75, 2.1):                # lápides
        base = float(np.interp(gx, xs, hill)) + 0.03
        pen.poly([(gx - 0.025, base), (gx + 0.025, base), (gx + 0.025, base - 0.05), (gx - 0.025, base - 0.05)], (14, 6, 18))
        pen.ellipse(gx, base - 0.05, 0.025, 0.02, (14, 6, 18))
    land_c, land_a = pen.done()
    eyes = [(0.42, 0.9, 0.1), (1.15, 0.93, 0.45), (1.9, 0.91, 0.7), (2.6, 0.94, 0.25), (0.95, 0.97, 0.85)]
    bats = [(rng.random(), 0.1 + rng.random() * 0.35, rng.random(), 0.6 + rng.random() * 0.5) for _ in range(6)]

    def render(p):
        img = sky + stars(p) + lin((255, 150, 80)) * halo[..., None]
        img = over(img, moon_c, moon_a)
        # morcegos cruzando o céu (uma travessia por loop), batendo asa
        pen = Pen(fr)
        for (x0, y0, ph, sc) in bats:
            f = (x0 + p) % 1.0
            x = -0.1 + f * 3.2
            y = y0 + 0.04 * math.sin(TAU * (f * 2 + ph))
            flap = math.sin(TAU * (p * 8 + ph))
            s = 0.018 * sc
            wing = s * (0.4 + 0.9 * flap)
            pen.poly([(x - 2.2 * s, y - wing), (x - 1.1 * s, y - wing * 0.2), (x - 0.4 * s, y + 0.3 * s), (x, y - 0.3 * s),
                      (x + 0.4 * s, y + 0.3 * s), (x + 1.1 * s, y - wing * 0.2), (x + 2.2 * s, y - wing),
                      (x + 0.9 * s, y + 0.5 * s), (x, y + 0.6 * s), (x - 0.9 * s, y + 0.5 * s)], (12, 4, 16))
        bc, ba = pen.done()
        img = over(img, bc, ba)
        img = over(img, land_c, land_a)
        fog = loop_fbm(u * 1.6, v * 5, p, dx=0.6, octaves=5, seed=6)
        low = smooth(0.55, 0.95, v)
        img += lin((150, 90, 200)) * (smooth(0.4, 0.8, fog) * low * 0.35)[..., None]
        for (ex, ey, ph) in eyes:                     # olhos no escuro: abrem, olham, piscam
            t = (p + ph) % 1.0
            open_ = smooth(0.0, 0.05, t) * smooth(0.6, 0.55, t)
            blink = 0.0 if 0.3 < t < 0.33 else 1.0
            a = open_ * blink
            if a <= 0:
                continue
            for dx in (-0.012, 0.012):
                stamp(img, (ex + dx) * fr.H, ey * fr.H, 1.4 * fr.s, lin((255, 230, 80)), 2.2 * a, sx=1.3, sy=0.7)
        return finish(img, fr, 0.4, threshold=0.4)
    return render


# ===========================================================================
# 16. NEVE DE DEZEMBRO (sazonal)
# ===========================================================================

@scene('neve', frames=120, poster=0.0)
def neve(fr):
    u, v = fr.u, fr.v
    sky = vgrad(fr, [(0, (8, 14, 36)), (0.6, (24, 40, 80)), (1, (40, 56, 96))])
    stars = stars_layer(fr, 90, 101, vmax=0.45)
    rng = np.random.default_rng(51)
    xs = np.linspace(0, 3, 200)
    pen = Pen(fr)
    mtn = np.full_like(xs, 0.62)
    for _ in range(9):
        px_, ph_ = rng.random() * 3.2 - 0.1, 0.22 + rng.random() * 0.2
        mtn = np.minimum(mtn, 0.62 - ph_ + np.abs(xs - px_) * (0.55 + rng.random() * 0.35))
    mtn += 0.006 * np.sin(xs * 37)
    pen.poly([(0, 1.02)] + list(zip(xs, mtn)) + [(3, 1.02)], (44, 58, 98))
    mtn_c, mtn_a = pen.done()
    prof = np.interp(u[0], xs, mtn)[None, :]
    snowcap = smooth(0.075, 0.045, v - prof + 0.03 * (fbm(u * 14, v * 14, 3, seed=2) - 0.5)) * smooth(0.5, 0.44, v) * mtn_a
    pen = Pen(fr)                                         # campo de neve onde ficam as árvores
    pen.poly([(0, 1.02)] + [(x, 0.7 + 0.02 * math.sin(x * 2.3 + 1)) for x in np.linspace(0, 3, 50)] + [(3, 1.02)], (120, 136, 176))
    field_c, field_a = pen.done()
    rows = []
    lights = []
    for depth, (yb, n, sc, col, snow) in enumerate(((0.8, 26, 0.6, (26, 46, 62), (150, 170, 200)),
                                                    (0.9, 18, 0.85, (14, 30, 38), (190, 205, 230)),
                                                    (1.02, 11, 1.2, (6, 16, 20), (225, 235, 250)))):
        pen = Pen(fr)
        snow_pen = Pen(fr)
        for _ in range(n):
            x = rng.random() * 3.1 - 0.05
            h = (0.18 + rng.random() * 0.12) * sc
            w = h * 0.42
            base = yb - rng.random() * 0.03
            pen.poly([(x - 0.006 * sc, base), (x + 0.006 * sc, base), (x + 0.006 * sc, base - h * 0.2), (x - 0.006 * sc, base - h * 0.2)], col)
            for k in range(4):
                ty = base - h * (0.15 + k * 0.22)
                tw = w * (1 - k * 0.2)
                pen.poly([(x - tw, ty), (x + tw, ty), (x, ty - h * 0.38)], col)
                snow_pen.poly([(x - tw * 0.32, ty - h * 0.38 * 0.66), (x, ty - h * 0.38), (x + tw * 0.32, ty - h * 0.38 * 0.66),
                               (x + tw * 0.1, ty - h * 0.38 * 0.62), (x, ty - h * 0.38 * 0.72), (x - tw * 0.14, ty - h * 0.38 * 0.63)], snow)
            if depth == 2 and rng.random() < 0.6:
                for _ in range(14):
                    t = rng.random()
                    yy = base - h * (0.1 + 0.75 * t)
                    xx = x + (rng.random() - 0.5) * 2 * w * (1 - t) * 0.9
                    lights.append((xx, yy, rng.random(), [(255, 80, 60), (255, 200, 80), (80, 200, 255), (120, 255, 120)][int(rng.integers(4))]))
        rows.append((pen.done(), snow_pen.done()))
    pen = Pen(fr)                                         # a cabana com a janela acesa
    cx, cy = 1.95, 0.9
    pen.poly([(cx - 0.09, cy), (cx + 0.09, cy), (cx + 0.09, cy - 0.07), (cx, cy - 0.13), (cx - 0.09, cy - 0.07)], (30, 22, 26))
    cab_c, cab_a = pen.done()
    pen = Pen(fr)
    pen.poly([(cx - 0.1, cy - 0.065), (cx, cy - 0.135), (cx + 0.1, cy - 0.065), (cx + 0.1, cy - 0.055), (cx, cy - 0.12), (cx - 0.1, cy - 0.055)], (230, 236, 250))
    roof_c, roof_a = pen.done()
    win = smooth(0.003, 0, np.maximum(np.abs(u - (cx + 0.03)) - 0.022, np.abs(v - (cy - 0.04)) - 0.018))
    flakes = [tuple(rng.random(5)) for _ in range(260)]

    def render(p):
        img = sky + stars(p)
        img = over(img, mtn_c, mtn_a)
        img = over(img, ramp(v, [(0.3, (210, 220, 245)), (0.6, (150, 165, 200))]), snowcap)
        img = over(img, field_c * (0.85 + 0.25 * smooth(0.7, 1.0, v))[..., None], field_a)
        for i, ((c, a), (sc_, sa_)) in enumerate(rows):
            img = over(img, c, a)
            img = over(img, sc_, sa_)
            img += lin((140, 160, 210)) * (0.05 * (2 - i) * smooth(0.6, 1.0, v))[..., None]       # névoa entre as fileiras
            if i == 1:
                img = over(img, cab_c, cab_a)
                img = over(img, roof_c, roof_a)
                img += lin((255, 190, 100)) * (win * 1.6 + np.exp(-np.hypot(u - cx - 0.03, v - cy + 0.04) / 0.08) * 0.25)[..., None]
        for (x, y, ph, col) in lights:
            tw = 0.4 + 0.6 * max(0.0, math.sin(TAU * (p * 2 + ph)))
            stamp(img, x * fr.H, y * fr.H, 0.9 * fr.s, lin(col), 2.2 * tw)
        for (x0, y0, ph, sz, k) in flakes:              # três camadas de neve (perto cai mais rápido)
            layer = 0 if sz < 0.6 else (1 if sz < 0.9 else 2)
            speed = (1, 1, 2)[layer]
            f = (y0 + p * speed) % 1.0
            x = (x0 * 3 + 0.03 * math.sin(TAU * (p * speed + ph)) + f * 0.05) * fr.H
            y = (f * 1.1 - 0.05) * fr.H
            r = (0.7, 1.2, 2.6)[layer] * fr.s
            stamp(img, x, y, r, lin((240, 245, 255)), (0.5, 0.7, 0.35)[layer] * (1.0 + 0.0 * k))
        return finish(img, fr, 0.35, threshold=0.5)
    return render


# ===========================================================================
# 17. CONSTELAÇÃO PESSOAL (conquista: 100 seguidores)
# ===========================================================================

@scene('constelacao', frames=120, poster=0.68)
def constelacao(fr):
    u, v = fr.u, fr.v
    bg = vgrad(fr, [(0, (3, 6, 20)), (1, (8, 10, 30))])
    band = fbm(u * 1.5 + v * 0.8, v * 3 - u * 0.3, 5, seed=17)
    milky = np.exp(-((v - 0.65 + (u - 1.5) * 0.18) / 0.2) ** 2) * smooth(0.35, 0.8, band)
    bg += ramp(band, [(0, (30, 30, 80)), (1, (120, 110, 170))]) * (milky * 0.25)[..., None]
    stars = stars_layer(fr, 360, 111, size=(0.4, 1.2))
    # "A Pena": a haste e as barbas de uma pena de escrever
    shaft = [(1.0, 0.86), (1.25, 0.66), (1.5, 0.48), (1.78, 0.32), (2.05, 0.18)]
    barbs = [(1.25, 0.66, 1.12, 0.48), (1.5, 0.48, 1.38, 0.28), (1.78, 0.32, 1.7, 0.12),
             (1.25, 0.66, 1.45, 0.76), (1.5, 0.48, 1.72, 0.56), (1.78, 0.32, 1.98, 0.38)]
    segs = [(shaft[i], shaft[i + 1]) for i in range(len(shaft) - 1)] + [((a, b), (c, d)) for a, b, c, d in barbs]
    nodes = sorted(set([pt for s_ in segs for pt in s_]))
    rng = np.random.default_rng(3)
    meteor_y = 0.18

    def render(p):
        img = bg + stars(p)
        # desenha as linhas uma a uma (0 → 0.55), segura acesa, apaga no fim do loop
        draw = smooth(0.0, 0.55, p)
        alive = 1 - smooth(0.88, 1.0, p)
        total = len(segs)
        pen = Pen(fr)
        tipx = tipy = None
        for i, ((x0, y0), (x1, y1)) in enumerate(segs):
            k = np.clip(draw * total - i, 0, 1)
            if k <= 0:
                continue
            xe, ye = x0 + (x1 - x0) * k, y0 + (y1 - y0) * k
            pen.line([(x0, y0), (xe, ye)], 0.0026, (150, 190, 255))
            if k < 1:
                tipx, tipy = xe, ye
        lc, la = pen.done()
        img += lc * (blur(la, 0.8 * fr.s) * 0.9 * alive)[..., None]
        img += lin((90, 130, 255)) * (blur(la, 5 * fr.s) * 0.7 * alive)[..., None]
        if tipx is not None:
            sparkle(img, tipx * fr.H, tipy * fr.H, 4 * fr.s, lin((220, 235, 255)), 1.5)
        for j, (x, y) in enumerate(nodes):
            lit = 0.6 + 0.4 * alive * smooth(j / len(nodes) * 0.55 - 0.05, j / len(nodes) * 0.55 + 0.05, p)
            tw = 0.85 + 0.15 * math.sin(TAU * (p * 2 + j * 0.37))
            sparkle(img, x * fr.H, y * fr.H, (3.2 + (j % 3)) * fr.s, lin((235, 240, 255)), 1.1 * lit * tw)
        # uma estrela cadente por loop
        m = (p - 0.62) / 0.12
        if 0 <= m <= 1:
            for t in range(40):
                mm = m - t * 0.006
                if mm < 0:
                    break
                stamp(img, (0.3 + mm * 0.9) * fr.H, (meteor_y + mm * 0.18) * fr.H, 0.9 * fr.s, lin((220, 230, 255)),
                      1.0 * (1 - t / 40) * math.sin(math.pi * m))
        return finish(img, fr, 0.4, threshold=0.4)
    return render


# ===========================================================================
# 18. ARQUIVO INFINITO (conquista: 100 posts)
# ===========================================================================

@scene('arquivo', frames=120, poster=0.0)
def arquivo(fr):
    u, v = fr.u, fr.v
    cx, cy = 1.5, 0.48
    sx, sy = u - cx, v - cy
    f = 0.55
    hw, hh = 1.0, 0.55                                     # meia largura e meia altura do corredor
    wall = np.abs(sx) / hw > np.abs(sy) / hh
    z_wall = f * hw / np.maximum(np.abs(sx), 1e-3)
    z_fc = f * hh / np.maximum(np.abs(sy), 1e-3)
    z = np.where(wall, z_wall, z_fc)
    yw = sy * z / f                                        # altura na parede
    xw = sx * z / f                                        # posição no chão / teto
    fog = np.exp(-z / 5.5)
    side = (sx > 0).astype(np.int32)
    shelf_h = 0.22
    row = np.floor((yw + hh) / shelf_h).astype(np.int32)
    in_row = ((yw + hh) / shelf_h) % 1.0
    period = 1.0                                           # os livros se repetem a cada 1 unidade de corredor (a câmera anda isso por loop)
    pix = 1.0 / fr.H

    def render(p):
        zz = z + p * period
        book_w = 0.045
        bi = np.floor(zz / book_w).astype(np.int32)
        bi_mod = np.mod(bi, int(round(period / book_w)))
        h = ihash(bi_mod, row, side, seed=4)
        h2 = ihash(bi_mod, row, side, seed=9)
        tall = 0.62 + 0.33 * h
        book = (in_row > 0.1) & (in_row < 0.1 + tall * 0.88)
        hue = ramp(h2, [(0, (110, 36, 30)), (0.25, (50, 74, 46)), (0.5, (130, 96, 50)), (0.75, (54, 50, 92)), (1, (140, 60, 40))])
        gap = np.abs(((zz / book_w) % 1.0) - 0.5) > 0.46
        img = np.where((book & ~gap)[..., None], hue * (0.6 + 0.5 * h[..., None]), lin((40, 24, 14)))
        plank = (in_row < 0.1)
        img = np.where(plank[..., None], lin((70, 42, 22)), img)
        # chão de tábuas e teto escuro
        floor = (~wall) & (sy > 0)
        ceil = (~wall) & (sy < 0)
        boards = ((xw / 0.18) % 1.0 < 0.95)
        img = np.where(floor[..., None], lin((60, 36, 20)) * (0.7 + 0.3 * boards)[..., None], img)
        img = np.where(ceil[..., None], lin((18, 12, 10)), img)
        # luminárias a cada unidade: poças de luz quente
        lz = (zz % period) - 0.5 * period
        pool = np.exp(-(lz / 0.28) ** 2)
        light = 0.35 + 1.3 * pool * np.where(floor, np.exp(-np.abs(xw) / 0.6), 1.0)
        img = img * (light * fog)[..., None]
        lamp_y = -hh * 0.92
        for k in range(1, 9):
            zl = k * period - p * period + 0.5 * period
            if zl < 0.3:
                continue
            X = cx
            Y = cy + lamp_y * f / zl
            r = 2.5 * fr.s * f / zl * 2
            stamp(img, X * fr.H, Y * fr.H, max(r, 0.6), lin((255, 200, 120)), 3.0 * math.exp(-zl / 5.5))
            stamp(img, X * fr.H, Y * fr.H, max(r, 0.6) * 6, lin((255, 170, 90)), 0.25 * math.exp(-zl / 5.5))
        img += lin((255, 180, 110)) * (np.exp(-np.hypot(sx, sy) / 0.06) * 0.25)[..., None]
        return finish(img, fr, 0.35, threshold=0.5)
    return render


# ===========================================================================
# main
# ===========================================================================

def main():
    name, dst = sys.argv[1], sys.argv[2]
    mode = sys.argv[3] if len(sys.argv) > 3 else 'video'
    width = int(sys.argv[4]) if len(sys.argv) > 4 else 1200
    S = SCENES[name]
    fr = Frame(width)
    render = S['fn'](fr)
    n = S['frames']
    os.makedirs(dst, exist_ok=True)
    if mode == 'sheet':
        from PIL import Image
        picks = [S['poster'], (S['poster'] + 1 / 3) % 1, (S['poster'] + 2 / 3) % 1]
        ims = [encode(render(ph)) for ph in picks]
        sheet = Image.new('RGB', (fr.W, fr.H * 3))
        for j, im in enumerate(ims):
            sheet.paste(im, (0, fr.H * j))
        sheet.save(os.path.join(dst, f'{name}-sheet.png'))
        print('ok sheet', name)
        return
    with tempfile.TemporaryDirectory() as tmp:
        for i in range(n):
            encode(render(i / n)).save(os.path.join(tmp, f'{i:04d}.png'))
        encode(render(S['poster'])).save(os.path.join(dst, f'{name}.webp'), 'WEBP', quality=80, method=6)
        subprocess.run([
            'ffmpeg', '-y', '-loglevel', 'error', '-framerate', '24', '-i', os.path.join(tmp, '%04d.png'),
            '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart', '-an', os.path.join(dst, f'{name}.mp4'),
        ], check=True)
    print('ok', name, n, 'quadros')


if __name__ == '__main__':
    main()
