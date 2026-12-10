"""
Cerejeira ao Vento (Anime, lendária) — 2,4 s.
Fim de tarde de anime: céu rosa-lilás, nuvens recortadas, torii na colina e uma
cerejeira antiga. Uma rajada arranca as pétalas, que giram num redemoinho no
centro e (≈70 %) explodem numa chuva de pétalas com raios de luz.
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 72; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.8, 0.06, 6.0))
rng = random.Random(39)
cam = camera((0, -12, 0.3), (0, 0, 0.3), lens=52 if PORTRAIT else 40, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.3))
GUST, GATH, BOOM = F(0.3), F(0.44), F(0.7)
CX, CZ = 0.0, 0.6

sky, sky_em = backdrop(scr, 16, [(0, (1.0, 0.5, 0.32)), (0.3, (0.92, 0.32, 0.5)), (0.65, (0.4, 0.16, 0.55)), (1, (0.12, 0.06, 0.3))], size=46, center=(-3, -3))
keys(sky_em.inputs['Strength'], [(0, 0.95), (BOOM - 1, 1.0), (BOOM + 2, 1.25), (N - 1, 1.08)])
glow(scr, 'sun', (1.0, 0.7, 0.45), 6, 14, [(0, 0.45), (BOOM, 0.55), (N - 1, 0.5)], 2.2, x=-4.5, y=-1.6)
shape('sund', circle_pts(-4.5, -1.6, 0.9, 64), emit_mat('sunm', (1.0, 0.92, 0.75), 2.2), 14)
# nuvens recortadas de anime
def cloud(name, x, z, sc, depth, base, top):
    root = empty(name, (x, z), depth)
    bl = [(-1.6, 0, 0.55), (-0.8, 0.3, 0.8), (0.2, 0.45, 0.95), (1.1, 0.25, 0.75), (1.8, 0.0, 0.5)]
    for k, (bx, bz, r) in enumerate(bl):
        shape(f'{name}b{k}', circle_pts(bx * sc, bz * sc, r * sc, 40), base, 0, root)
        shape(f'{name}t{k}', circle_pts(bx * sc - 0.08 * sc, bz * sc + 0.1 * sc, r * sc * 0.86, 40), top, -0.01, root)
    shape(f'{name}f', [(-2.2 * sc, 0), (2.4 * sc, 0), (2.4 * sc, -0.35 * sc), (-2.2 * sc, -0.35 * sc)], base, 0, root)
    return root
CB, CT = emit_mat('cb', (0.62, 0.3, 0.55), 1.0), emit_mat('ct', (1.0, 0.68, 0.62), 1.0)
for i, (x, z, sc, d) in enumerate([(-5.5, 3.6, 0.9, 13), (3.8, 4.3, 1.1, 13.2), (6.5, 2.2, 0.6, 12.8), (-1.5, 5.4, 0.7, 13.4)]):
    c = cloud(f'cl{i}', x, z, sc, d, CB, CT)
    c.keyframe_insert('location', frame=0); c.location.x += 0.6; c.keyframe_insert('location', frame=N - 1)
# montanhas e colinas
def hill(name, base, amp, freq, ph, depth, col):
    pts = [(-16, -12)] + [(-16 + i * 0.4, base + amp * math.sin(i * 0.4 * freq + ph) + amp * 0.4 * math.sin(i * 0.4 * freq * 2.3 + ph)) for i in range(81)] + [(16, -12)]
    shape(name, pts, emit_mat(name + 'm', col, 1.0), depth)
hill('mt', -0.6, 0.8, 0.35, 1.0, 11, (0.5, 0.33, 0.62))
hill('hl', -1.9, 0.35, 0.5, 2.0, 8, (0.32, 0.2, 0.45))
TOR = emit_mat('torii', (0.55, 0.06, 0.08), 1.0)
tx, tz = -3.2, -1.62
for sx in (-1, 1): shape(f'tp{sx}', [(tx + sx * 0.32 - 0.03, tz), (tx + sx * 0.32 + 0.03, tz), (tx + sx * 0.3 + 0.025, tz + 0.75), (tx + sx * 0.3 - 0.025, tz + 0.75)], TOR, 7.9)
shape('tk', [(tx - 0.48, tz + 0.78), (tx + 0.48, tz + 0.78), (tx + 0.52, tz + 0.88), (tx - 0.52, tz + 0.88)], TOR, 7.9)
shape('tn', [(tx - 0.38, tz + 0.6), (tx + 0.38, tz + 0.6), (tx + 0.38, tz + 0.65), (tx - 0.38, tz + 0.65)], TOR, 7.9)
# colina da frente com capim
FG = emit_mat('fg', (0.16, 0.09, 0.22), 1.0)
fgp = [(-16, -12)] + [(-16 + i * 0.4, -2.5 + 0.9 * math.exp(-((-16 + i * 0.4 - 3.8) / 4.0) ** 2)) for i in range(81)] + [(16, -12)]
shape('fghill', fgp, FG, 3)
GRASS = emit_mat('grass', (0.2, 0.11, 0.26), 1.0)
blades = []
for i in range(130):
    x = rng.uniform(-9, 9); zb = -2.5 + 0.9 * math.exp(-((x - 3.8) / 4.0) ** 2) - 0.05; h = rng.uniform(0.2, 0.45)
    root = empty(f'gb{i}', (x, zb), 2.95)
    shape(f'gbs{i}', [(-0.025, 0), (0.025, 0), (0.005, h)], GRASS, 0, root); blades.append(root)
for i, b in enumerate(blades):
    ph = rng.uniform(0, 6)
    for f in range(0, N, 3):
        wind = 0.15 + (0.45 if GUST <= f <= BOOM + 8 else 0.0) * math.sin(min(1, (f - GUST) / 6) * math.pi / 2 if f >= GUST else 0)
        b.rotation_euler = (0, wind + 0.12 * math.sin(f * 0.35 + ph), 0); b.keyframe_insert('rotation_euler', frame=f)
# cerejeira
TREE = empty("tree", (4.0 if not PORTRAIT else 1.7, -1.75), 2.5); TREE.scale = (1.28,) * 3 if not PORTRAIT else (1.1,) * 3
BARK = emit_mat('bark', (0.12, 0.05, 0.07), 1.0)
ends = []
def branch(p, a, L, w, d, r):
    if d == 0 or L < 0.1:
        ends.append(p); return
    q = (p[0] + math.cos(a) * L, p[1] + math.sin(a) * L)
    shape(f'br{len(ends)}_{d}_{r.random():.5f}', [(p[0] - math.sin(a) * w, p[1] + math.cos(a) * w), (q[0] - math.sin(a) * w * 0.7, q[1] + math.cos(a) * w * 0.7),
                                               (q[0] + math.sin(a) * w * 0.7, q[1] - math.cos(a) * w * 0.7), (p[0] + math.sin(a) * w, p[1] - math.cos(a) * w)], BARK, 0, TREE)
    n = 2 if d > 2 else 3
    for k in range(n):
        branch(q, a + r.uniform(-0.6, 0.6) + (k - (n - 1) / 2) * 0.35, L * r.uniform(0.62, 0.8), w * 0.68, d - 1, r)
    if d <= 2: ends.append(q)
branch((0, 0), math.pi / 2 + 0.25, 1.4, 0.2, 6, random.Random(4))
PINKS = [emit_mat(f'pk{i}', c, 1.0) for i, c in enumerate([(0.85, 0.22, 0.4), (0.95, 0.38, 0.55), (0.62, 0.12, 0.3), (1.0, 0.55, 0.7), (0.42, 0.07, 0.22)])]
for i, (x, z) in enumerate(ends):
    for k in range(6):
        r = rng.uniform(0.2, 0.38); dk = [4, 2, 0, 1, 3, 3][k]
        shape(f'bl{i}_{k}', circle_pts(x + rng.uniform(-0.32, 0.32) - 0.04 * k, z + rng.uniform(-0.15, 0.3) + 0.03 * k, r, 20), PINKS[dk], -0.01 - 0.004 * k - 0.0001 * i, TREE)
for f, r in [(0, 0.0), (GUST, 0.0), (GUST + 6, -0.06), (BOOM, -0.04), (BOOM + 6, -0.08), (N - 1, -0.03)]:
    TREE.rotation_euler = (0, -r, 0); TREE.keyframe_insert('rotation_euler', frame=f)
TCX = TREE.location.x

# pétalas: soltas pela rajada, redemoinho no centro, explosão
def petal_shape(name, mat, parent=None):
    pts = []
    for i in range(21):
        u = i / 20 * math.pi
        r = 0.5 + 0.5 * math.sin(u)
        pts.append((math.cos(u) * 0.45 * r * 0.6, math.sin(u) * 0.6))
    pts = [(x * 0.2, z * 0.2) for x, z in [(0, 0)] + [(0.3 * math.sin(t / 10 * math.pi), t / 10 * 0.9) for t in range(11)] + [(0.08, 0.92), (0, 0.84), (-0.08, 0.92)] + [(-0.3 * math.sin(t / 10 * math.pi), t / 10 * 0.9) for t in range(10, -1, -1)]]
    return shape(name, pts, mat, 0, parent)
PM = [emit_mat(f'pm{i}', c, 1.1) for i, c in enumerate([(1.0, 0.38, 0.58), (1.0, 0.55, 0.72), (0.9, 0.28, 0.48), (1.0, 0.75, 0.85)])]
def smooth(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
for i in range(240):
    root = empty(f'pt{i}', (0, 0), 0); petal_shape(f'pts{i}', PM[i % 4], root)
    on_tree = i < 150
    if on_tree:
        ex, ez = ends[i % len(ends)]; TSC = TREE.scale[0]; x0, z0 = TCX + ex * TSC + rng.uniform(-0.3, 0.3), -1.75 + ez * TSC + rng.uniform(-0.2, 0.3); d0 = rng.uniform(1.6, 2.2)
        rel = GUST + rng.randint(-4, 10)
    else:
        x0, z0, d0 = rng.uniform(-9, 9), rng.uniform(-3, 5), rng.uniform(-4, 6); rel = 0
    th = rng.uniform(0, math.tau); rr = rng.uniform(0.6, 3.2); dd = rng.uniform(-3, 2.5)
    ang = rng.uniform(0, math.tau); spd = rng.uniform(3.5, 9.0); sc = rng.uniform(1.1, 1.9)
    rx, ry, rz = rng.uniform(0, 6), rng.uniform(0, 6), rng.uniform(-0.3, 0.3)
    w0 = rng.uniform(0.04, 0.08)
    for f in range(N):
        # deriva com o vento
        t = max(0, f - rel); gust = 2.2 if f >= GUST else 1.0
        dx = -w0 * t * gust * 1.4 if on_tree else -w0 * f * gust; dz = 0.25 * math.sin(f * 0.25 + rx) - 0.012 * t
        A = (x0 + dx, z0 + dz, d0)
        # redemoinho
        k = smooth((f - GATH) / (BOOM - 2 - GATH))
        a = th + 0.32 * (f - GATH); r = rr * (1 - 0.55 * k)
        S = (CX + math.cos(a) * r * 1.3, CZ + math.sin(a) * r * 0.75, dd * (1 - 0.5 * k))
        P = tuple(A[j] * (1 - k) + S[j] * k for j in range(3))
        if f >= BOOM:
            u = f - BOOM; a0 = th + 0.32 * (BOOM - GATH); r0 = rr * 0.45
            S0 = (CX + math.cos(a0) * r0 * 1.3, CZ + math.sin(a0) * r0 * 0.75, dd * 0.5)
            e = 1 - math.exp(-u / 5.0)
            P = (S0[0] + math.cos(ang) * spd * e - 0.05 * u, S0[1] + math.sin(ang) * spd * 0.65 * e - 0.02 * u, S0[2] - 3.0 * e * (0.5 + 0.5 * math.sin(ang * 3)))
        hide = on_tree and f < rel
        root.location = scr(*P) if not hide else scr(99, 99, 0)
        root.rotation_euler = (rx + f * 0.25, ry + f * 0.18, rz + 0.3 * math.sin(f * 0.3 + rx))
        root.scale = (sc,) * 3
        root.keyframe_insert('location', frame=f); root.keyframe_insert('rotation_euler', frame=f)
    root.keyframe_insert('scale', frame=0)

# fitas de luz do redemoinho
for k in range(3):
    pts = []
    for j in range(90):
        u = j / 89; a = k * math.tau / 3 + u * 3.4 * math.pi; r = 3.2 * (1 - u) + 0.35
        pts.append((CX + math.cos(a) * r * 1.3, CZ + math.sin(a) * r * 0.75))
    rm = add_mat(f'rib{k}', (1.0, 0.85, 0.92), 0.0)
    keys(strength(rm), [(0, 0.0), (GATH, 0.0), (GATH + 6, 0.6), (BOOM - 1, 1.0), (BOOM + 2, 0.0)])
    rb = stroke(f'rib{k}', pts, rm, 0.012, 0.3 - k * 0.2, smooth=True)
    rb.location = scr(0, 0, 0) - scr(0, 0, 0); cu = rb.data; cu.bevel_factor_mapping_start = 'SPLINE'; cu.bevel_factor_mapping_end = 'SPLINE'
    for f, a0, a1 in [(0, 0.0, 0.0), (GATH, 0.0, 0.0), (GATH + 8, 0.0, 0.45), (BOOM - 2, 0.55, 1.0), (BOOM, 0.98, 1.0)]:
        cu.bevel_factor_start = a0; cu.bevel_factor_end = a1
        cu.keyframe_insert('bevel_factor_start', frame=f); cu.keyframe_insert('bevel_factor_end', frame=f)
# estouro: raios suaves, brilho, faíscas
RAY = add_mat('ray', (1.0, 0.85, 0.9), 0.0)
keys(strength(RAY), [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 2, 0.07), (BOOM + 12, 0.03), (N - 1, 0.015)])
rays = empty('rays', (CX, CZ), 5)
for k in range(14):
    a = k / 14 * math.tau; w = 0.05 + 0.04 * (k % 3)
    shape(f'ray{k}', [(0, 0), (math.cos(a - w) * 14, math.sin(a - w) * 14), (math.cos(a + w) * 14, math.sin(a + w) * 14)], RAY, 0, rays)
for f in range(0, N, 3): rays.rotation_euler = (0, f * 0.006, 0); rays.keyframe_insert('rotation_euler', frame=f)
glow(scr, 'core', (1.0, 0.8, 0.88), 3.0, 0.5, [(0, 0.0), (GATH, 0.0), (BOOM - 2, 0.45), (BOOM, 0.8), (BOOM + 8, 0.25), (N - 1, 0.12)], 2.2, x=CX, y=CZ)
glow(scr, 'flash', (1.0, 0.82, 0.9), 16, -1, [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 1, 0.12), (BOOM + 6, 0.03), (N - 1, 0.01)], 1.6)
shockwave(scr, (1.0, 0.75, 0.88), BOOM + 1, BOOM + 14, 0.8, 10, 0.3, 0.015, 0.5, x=CX, y=CZ)
burst(scr, 40, [(1.0, 0.95, 0.85), (1.0, 0.75, 0.85)], BOOM, N - 1, dist=(2, 7), size=(0.015, 0.03), strength_=5.0, seed=11, origin=(CX, CZ, 0.5), stretch=1.5)
camera_move(cam, [(0, 0.0), (BOOM, 1.2), (N - 1, 1.7)], shake=(BOOM, BOOM + 6, 0.05))
still_or_anim(s, OUT)
