"""
Comeback (K-Pop, lendária) — 2,4 s.
Arena no escuro: um holofote acha a silhueta no palco; ondas de lightsticks
correm pela plateia no ritmo, lasers cortam a fumaça e o painel de LED enche
batida a batida até (≈70 %) o palco explodir em contraluz e papel metálico.
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 72; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.8, 0.06, 6.5))
rng = random.Random(1004)
cam = camera((0, -12, 0.0), (0, 0, 0.4), lens=36 if PORTRAIT else 46, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.4))
SPOT, BOOM = F(0.12), F(0.7)
BEATS = [F(0.24), F(0.34), F(0.44), F(0.52), F(0.6), F(0.66)]
WAVES = [F(0.26), F(0.46)]
PURP, PINK, CYAN = (0.55, 0.2, 1.0), (1.0, 0.25, 0.6), (0.2, 0.8, 1.0)

sky, sky_em = backdrop(scr, 18, [(0, (0.06, 0.02, 0.12)), (0.6, (0.015, 0.005, 0.04)), (1, (0.004, 0.002, 0.01))], size=60, center=(0, 2))
keys(sky_em.inputs['Strength'], [(0, 0.6)] + [(b, 0.9) for b in BEATS] + [(b + 2, 0.7) for b in BEATS] + [(BOOM, 2.0), (BOOM + 6, 1.2), (N - 1, 1.0)])
# fumaça de palco
for i in range(6):
    m, g = billboard_mat(f'haze{i}', (0.5, 0.35, 0.9), noise=dict(scale=1.6, detail=6, lo=0.4, hi=0.8, w=[(0, i), (N - 1, i + 0.8)], offset=(i * 3, 0, 0)), strength_=0.0)
    keys(g.inputs[1], [(0, 0.08), (BOOM - 1, 0.18), (BOOM + 1, 0.45), (N - 1, 0.22)])
    card(scr, f'haze{i}', m, rng.uniform(-6, 6), rng.uniform(-0.5, 2.5), 9.5 - i * 0.3, 6, 3)

# ---------- palco ----------
STG = empty('stage', (0, 0), 10)
DARK = emit_mat('dark', (0.006, 0.004, 0.012))
shape('deck', [(-9, -1.2), (9, -1.2), (10, -1.7), (-10, -1.7)], emit_mat('deckm', (0.05, 0.03, 0.08), 1.0), 0, STG)
shape('deckf', [(-10, -1.7), (10, -1.7), (10, -9), (-10, -9)], DARK, 0, STG)
EDGE = add_mat('edge', PINK, 0.0)
keys(strength(EDGE), [(0, 0.0), (SPOT, 0.4)] + [(b, 3.0) for b in BEATS] + [(b + 3, 0.8) for b in BEATS] + [(BOOM, 6.0), (N - 1, 3.0)])
stroke('edge', [(-9.5, -1.45), (9.5, -1.45)], EDGE, 0.03, -0.05, STG)
# painel de LED: colunas que acendem batida a batida
LED = []
cols, rows = 24, 9
for c in range(cols):
    k = abs(c - (cols - 1) / 2) / ((cols - 1) / 2)    # 0 no centro, 1 na borda
    m = add_mat(f'led{c}', PURP if c % 2 else PINK, 0.0)
    on = BEATS[min(len(BEATS) - 1, int(k * len(BEATS)))] if k < 0.999 else BEATS[-1]
    kk = [(0, 0.05), (on - 1, 0.05), (on, 2.2), (on + 3, 0.9)]
    kk += [(b, 1.8) for b in BEATS if b > on] + [(BOOM - 1, 1.0), (BOOM, 2.6), (BOOM + 5, 1.3), (N - 1, 1.1)]
    kk = sorted({f: v for f, v in kk}.items())
    keys(strength(m), kk)
    x = -6 + c * 0.5
    for r in range(rows):
        z = -0.9 + r * 0.42
        shape(f'px{c}_{r}', [(x + 0.03, z), (x + 0.47, z), (x + 0.47, z + 0.38), (x + 0.03, z + 0.38)], m, 2.0, STG)
shape('ledbg', [(-6.3, -1.1), (6.3, -1.1), (6.3, 2.95), (-6.3, 2.95)], emit_mat('ledbgm', (0.01, 0.005, 0.02)), 2.1, STG)
# treliças
TRUSS = emit_mat('truss', (0.03, 0.025, 0.05), 1.0)
for sx in (-1, 1):
    stroke(f'tv{sx}', [(sx * 7, -1.2), (sx * 7, 4.2)], TRUSS, 0.08, 1.0, STG)
stroke('th', [(-7.5, 4.0), (7.5, 4.0)], TRUSS, 0.08, 1.0, STG)
for i in range(16):
    x = -7 + i * 14 / 15; stroke(f'tz{i}', [(x, 3.85), (x + 0.45, 4.15)], TRUSS, 0.02, 1.0, STG)
# silhueta no palco (braço erguido)
IDOL = empty('idol', (0, -1.2), -0.5, STG)
SIL = emit_mat('sil', (0.003, 0.002, 0.006))
body = [(-0.18, 0), (-0.1, 0.0), (-0.05, 0.75), (0.05, 0.75), (0.12, 0.0), (0.2, 0), (0.12, 0.85), (0.22, 1.45), (0.48, 1.95), (0.62, 2.5), (0.52, 2.55), (0.36, 2.02),
        (0.15, 1.6), (0.13, 1.72), (-0.13, 1.72), (-0.22, 1.5), (-0.45, 1.15), (-0.55, 0.95), (-0.46, 0.9), (-0.3, 1.1), (-0.16, 1.3), (-0.16, 0.85)]
shape('idolb', body, SIL, 0, IDOL)
shape('idolh', circle_pts(0.0, 1.9, 0.15, 24), SIL, 0, IDOL)
shape('hair', [(-0.17, 1.95), (-0.12, 2.1), (0.1, 2.1), (0.2, 1.92), (0.16, 1.75), (0.13, 1.92)], SIL, -0.01, IDOL)
RIM = add_mat('rimidol', (1.0, 0.85, 1.0), 0.0)
keys(strength(RIM), [(0, 0.0), (SPOT, 0.0), (SPOT + 2, 1.5), (BOOM, 4.0), (N - 1, 2.5)])
stroke('rim', [(x + 0.015, z + 0.01) for x, z in body[5:12]], RIM, 0.012, -0.01, IDOL)
stroke('rimh', circle_pts(0.0, 1.9, 0.152, 24, 0.0, math.pi * 0.7), RIM, 0.01, -0.01, IDOL)
for f, sc in [(0, 1.0), (BOOM - 2, 1.0), (BOOM, 1.04), (BOOM + 4, 1.0)]:
    IDOL.scale = (sc,) * 3; IDOL.keyframe_insert('scale', frame=f)
# contraluz atrás da silhueta
glow(scr, 'backlight', (0.85, 0.6, 1.0), 7, 11.2, [(0, 0.0), (SPOT, 0.3)] + [(b, 0.5) for b in BEATS] + [(BOOM, 1.1), (BOOM + 6, 0.6), (N - 1, 0.5)], 2.0, y=0.0)
# holofote de cima
SPM = add_mat('spot', (1.0, 0.95, 0.9), 0.0)
keys(strength(SPM), [(0, 0.0), (SPOT - 1, 0.0), (SPOT, 0.35), (SPOT + 3, 0.18), (BOOM, 0.25), (N - 1, 0.12)])
shape('spot', [(-0.12, 7), (0.12, 7), (0.9, -1.2), (-0.9, -1.2)], SPM, -0.3, STG)
shape('spotp', [(math.cos(a) * 1.0, -1.35 + math.sin(a) * 0.14) for a in [i / 30 * math.tau for i in range(30)]], SPM, -0.32, STG)
# holofotes coloridos que varrem
for k, (x0, c) in enumerate([(-6.5, PURP), (-3.5, PINK), (3.5, CYAN), (6.5, PURP)]):
    root = empty(f'beam{k}', (x0, 4.0), 0.5, STG); m = add_mat(f'beam{k}', c, 0.0)
    keys(strength(m), [(0, 0.0), (BEATS[0] - 1, 0.0)] + [(b, 0.16) for b in BEATS] + [(b + 3, 0.06) for b in BEATS] + [(BOOM, 0.3), (N - 1, 0.12)])
    shape(f'beamm{k}', [(-0.06, 0), (0.06, 0), (1.1, -9), (-1.1, -9)], m, 0, root)
    ph = k * 1.3
    for f in range(0, N, 2):
        ang = 0.45 * math.sin(f * 0.16 + ph) if f < BOOM - 4 else (-0.25 if x0 > 0 else 0.25) * min(1, (f - BOOM + 4) / 4)
        root.rotation_euler = (0, ang, 0); root.keyframe_insert('rotation_euler', frame=f)
# lasers em leque
for k in range(8):
    side = -1 if k < 4 else 1; i = k % 4
    root = empty(f'las{k}', (side * 6.2, 3.6), -0.2, STG); m = add_mat(f'las{k}', CYAN if i % 2 else (0.3, 1.0, 0.5), 0.0)
    kk = [(0, 0.0)]
    for b in BEATS[2:]:
        kk += [(b - 1, 0.0), (b, 1.4), (b + 2, 0.0)]
    kk += [(BOOM - 1, 0.0), (BOOM, 1.6), (N - 1, 0.9)]
    keys(strength(m), kk)
    stroke(f'lasm{k}', [(0, 0), (0, -16)], m, 0.012, 0, root)
    for f in range(0, N, 2):
        base = side * (0.5 + i * 0.22)
        root.rotation_euler = (0, base + 0.2 * math.sin(f * 0.25 + k), 0); root.keyframe_insert('rotation_euler', frame=f)

# ---------- plateia: cabeças + lightsticks em onda ----------
NB = 16
def wave_keys(bi):
    x = bi / (NB - 1)
    kk = [(0, 0.15), (SPOT, 0.35)]
    for w in WAVES:
        t = w + round(x * 10)
        kk += [(t - 3, 0.6), (t, 3.2), (t + 4, 0.8)]
    kk += [(BOOM - 1, 1.0), (BOOM, 4.0), (BOOM + 6, 2.2), (N - 1, 1.8)]
    return sorted({f: v for f, v in kk}.items())
STK = []
for bi in range(NB):
    m = add_mat(f'ls{bi}', PURP, 0.0); keys(strength(m), wave_keys(bi))
    m2 = add_mat(f'lsp{bi}', PINK, 0.0); keys(strength(m2), [(f, v * 0.85) for f, v in wave_keys(bi)])
    STK.append((m, m2))
HEAD = emit_mat('heads', (0.02, 0.012, 0.035))
XR = 10 if not PORTRAIT else 7
for r in range(6):
    d = 6.5 - r * 1.8; zb = -2.0 - r * 0.42
    pts = [(-14, -12)]
    x = -14
    while x < 14:
        hr = rng.uniform(0.16, 0.22)
        for a in range(0, 13):
            aa = math.pi - a / 12 * math.pi; pts.append((x + hr + math.cos(aa) * hr, zb + 0.3 + math.sin(aa) * hr))
        pts.append((x + 2 * hr + 0.03, zb + 0.05)); x += 2 * hr + rng.uniform(0.02, 0.12)
    pts.append((14, -12)); shape(f'heads{r}', pts, HEAD, d)
    for j in range(int(40 + r * 8)):
        x = rng.uniform(-XR - r, XR + r); bi = min(NB - 1, max(0, int((x + XR + r) / (2 * (XR + r)) * NB)))
        hx, hz = x, zb + 0.75 + rng.uniform(0, 0.45)
        root = empty(f'st{r}_{j}', (hx, hz), d - 0.05)
        stroke(f'arm{r}_{j}', [(0, -0.6), (0, -0.05)], HEAD, 0.035, 0, root)
        mt = STK[bi][j % 3 == 0]
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.05 + 0.008 * r); bb = bpy.context.active_object
        bb.parent = root; bb.location = (0, 0, 0.05); bb.data.materials.append(mt)
        ph = rng.uniform(0, 6); amp = rng.uniform(0.15, 0.35)
        for f in range(0, N, 2):
            sw = amp * math.sin(f * 0.42 + ph) * (1.6 if f >= BOOM else 1.0)
            root.rotation_euler = (0, sw, 0); root.keyframe_insert('rotation_euler', frame=f)
# estouro
glow(scr, 'flash', (0.95, 0.8, 1.0), 20, 0, [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 1, 0.3), (BOOM + 6, 0.06), (N - 1, 0.02)], 1.6)
shockwave(scr, (1.0, 0.7, 1.0), BOOM, BOOM + 14, 1.0, 14, 0.22, 0.015, 9.0, y=0.3)
# papel metálico caindo
CF = []
for i, c in enumerate([(1.0, 0.8, 0.95), (0.85, 0.75, 1.0), (1.0, 0.9, 0.6), (0.7, 0.95, 1.0)]):
    m = add_mat(f'foil{i}', c, 0.0)
    keys(strength(m), [(f, (2.5 if (f + i * 2) % 5 < 2 else 0.6) if f >= BOOM else 0.0) for f in range(0, N)])
    CF.append(m)
for i in range(190):
    ob = plane(f'foil{i}'); ob.data.materials.append(CF[i % 4]); w, h = rng.uniform(0.035, 0.06), rng.uniform(0.08, 0.14)
    x0, z0, d = rng.uniform(-8, 8), rng.uniform(3.5, 6.5), rng.uniform(-6, 8); t0 = BOOM + rng.randint(-1, 5)
    vz = rng.uniform(0.09, 0.16); sw = rng.uniform(0, 6); spin = (rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4))
    for f in range(0, N, 1):
        u = max(0, f - t0)
        ob.location = scr(x0 + 0.3 * math.sin(f * 0.25 + sw), z0 - vz * u, d)
        ob.scale = (w, h, 1) if f >= t0 else (0, 0, 0); ob.rotation_euler = (1.2 + spin[0] * u, spin[1] * u, spin[2] * u)
        for pth in ('location', 'scale', 'rotation_euler'): ob.keyframe_insert(pth, frame=f)
camera_move(cam, [(0, 0.0), (BOOM - 1, 1.5), (BOOM + 3, 0.9), (N - 1, 1.6)], shake=(BOOM, BOOM + 8, 0.08))
still_or_anim(s, OUT)
