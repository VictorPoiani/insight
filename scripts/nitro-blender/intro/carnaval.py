"""
Carnaval (Datas, lendária) — 2,4 s.
Noite de sambódromo: holofotes varrendo e luzes desfocadas. Três batidas de
surdo abrem, aos poucos, o resplendor de plumas atrás de uma máscara de
paetês; no estouro (≈70 %) o leque abre inteiro, canhões de confete disparam
e serpentinas se desenrolam pela tela.
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 72; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.8, 0.07, 6.5))
rng = random.Random(2026)
cam = camera((0, -12, 0.3), (0, 0, 0.3), lens=34 if PORTRAIT else 40, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.3))
BEATS = [F(0.16), F(0.34), F(0.52)]; BOOM = F(0.7)
PAL = [(1.0, 0.12, 0.45), (1.0, 0.75, 0.05), (0.05, 0.85, 0.75), (0.55, 0.2, 1.0), (0.2, 0.85, 0.2), (1.0, 0.4, 0.05)]

sky, sky_em = backdrop(scr, 16, [(0, (0.4, 0.04, 0.3)), (0.45, (0.12, 0.02, 0.18)), (1, (0.02, 0.005, 0.05))], size=46, center=(0, -1))
keys(sky_em.inputs['Strength'], [(0, 0.8)] + [(b, 1.15) for b in BEATS] + [(BOOM, 1.4), (N - 1, 1.1)])
# luzes desfocadas da arquibancada
for i in range(46):
    c = PAL[i % len(PAL)]; x, z = rng.uniform(-11, 11), rng.uniform(-4.5, 1.0)
    ph = rng.randint(0, 8)
    glow(scr, f'bk{i}', c, rng.uniform(0.25, 0.6), 13, [(f, rng.uniform(0.25, 0.7) if (f // 4 + ph) % 3 else 0.12) for f in range(0, N, 4)], 1.4, x=x, y=z)
# holofotes
for k, (x0, c) in enumerate([(-7, (1.0, 0.6, 0.9)), (-2.5, (0.6, 0.9, 1.0)), (2.5, (1.0, 0.85, 0.5)), (7, (0.8, 0.6, 1.0))]):
    root = empty(f'beam{k}', (x0, -6), 11)
    m = add_mat(f'beam{k}', c, 0.0)
    keys(strength(m), [(0, 0.025), (BEATS[0], 0.04), (BOOM, 0.12), (N - 1, 0.07)])
    shape(f'beamm{k}', [(-0.08, 0), (0.08, 0), (1.3, 14), (-1.3, 14)], m, 0, root)
    ph = rng.uniform(0, 6)
    for f in range(0, N, 3):
        root.rotation_euler = (0, 0.35 * math.sin(f * 0.11 + ph), 0); root.keyframe_insert('rotation_euler', frame=f)

# ---------- resplendor de plumas ----------
FAN = empty('fan', (0, -0.15 if not PORTRAIT else 0.1), 2.0)
SC = 0.9 if PORTRAIT else 1.08
FAN.scale = (SC,) * 3
def open_p(f):
    """abertura do leque: degraus nas batidas, inteiro no estouro (com rebote)"""
    p = 0.0
    for i, b in enumerate(BEATS):
        if f >= b: p = 0.18 * (i + 1) + 0.06 * math.exp(-(f - b) / 2.0) * math.cos((f - b) * 0.9)
    if f >= BOOM:
        u = f - BOOM; p = 1.0 + 0.12 * math.exp(-u / 3.0) * math.cos(u * 0.8)
    return p
def feather(name, L, Wd, col, eye, depth, parent):
    root = empty(name, (0, 0), depth, parent)
    def outline_(k, Lk, Wk):
        n = 44; right, left = [], []
        for i in range(n + 1):
            u = i / n; z = 0.3 + u * Lk
            w = Wk * 2.46 * (u ** 1.2) * (1 - u) ** 0.4
            barb = 0.22 * Wk * abs(math.sin(i * 1.9 + k)) * u
            right.append((w + barb, z + 0.04 * barb)); left.append((-w - barb * 0.8, z + 0.04 * barb))
        return right + left[::-1]
    shape(name + 'm', outline_(0, L, Wd), emit_mat(name + 'c', col, 1.0), 0, root)
    hi = tuple(min(1.0, c * 0.75 + 0.22) for c in col)
    shape(name + 'h', [(x * 0.62, z * 0.98 + L * 0.06) for x, z in outline_(1, L * 0.9, Wd * 0.9)], emit_mat(name + 'hc', hi, 1.0), -0.005, root)
    if eye:
        ez = 0.3 + L * 0.74
        shape(name + 'e1', circle_pts(0, ez, Wd * 0.48, 24), emit_mat(name + 'e1m', eye[0], 1.0), -0.01, root)
        shape(name + 'e2', circle_pts(0, ez - 0.03, Wd * 0.3, 24), emit_mat(name + 'e2m', eye[1], 1.2), -0.012, root)
        shape(name + 'e3', circle_pts(0, ez - 0.05, Wd * 0.13, 16), emit_mat(name + 'e3m', (0.02, 0.02, 0.1), 1.0), -0.014, root)
    stroke(name + 'r', [(0, 0.3), (0, 0.3 + L * 0.9)], emit_mat(name + 'rm', (1.0, 0.95, 0.8), 1.0), 0.01, -0.02, root)
    return root
rows = [(19, 4.0, 0.5, 1.4, 0.3, True), (15, 3.0, 0.42, 1.25, 0.15, False), (11, 2.0, 0.34, 1.05, 0.0, False)]
feathers = []
for ri, (n, L, Wd, spread, depth, eyes) in enumerate(rows):
    for i in range(n):
        a = (i / (n - 1) - 0.5) * 2 * spread
        if ri == 0: col = PAL[i % 4]
        elif ri == 1: col = [(1.0, 0.85, 0.3), (1.0, 0.97, 0.9)][i % 2]
        else: col = PAL[(i + 2) % len(PAL)]
        fe = feather(f'f{ri}_{i}', L, Wd, col, ((0.02, 0.55, 0.5), (0.1, 0.2, 0.8)) if eyes else None, depth, FAN)
        feathers.append((fe, a, ri))
for fe, a, ri in feathers:
    for f in range(0, N):
        p = open_p(f); lag = max(0.0, min(1.0, p * (1 + 0.15 * ri)))
        fe.rotation_euler = (0, a * lag, 0); sc = 0.35 + 0.65 * min(1.0, p ** 0.7) + 0.04 * math.sin(f * 0.5 + a * 3) * (f > BOOM)
        fe.scale = (sc,) * 3
        fe.keyframe_insert('rotation_euler', frame=f); fe.keyframe_insert('scale', frame=f)
# halo dourado atrás das plumas
glow(scr, 'halo', (1.0, 0.55, 0.25), 6.0, 3.2, [(0, 0.15)] + [(b, 0.5) for b in BEATS] + [(b + 4, 0.25) for b in BEATS] + [(BOOM, 1.0), (BOOM + 6, 0.5), (N - 1, 0.4)], 2.0, y=0.6)

# ---------- máscara de paetês ----------
MK = empty('mask', (0, 0.55 if not PORTRAIT else 0.75), 0.5)
MK.scale = (SC,) * 3
half = [(0, 0.38), (0.35, 0.52), (0.85, 0.55), (1.35, 0.42), (1.75, 0.15), (1.95, -0.2), (1.8, -0.45), (1.4, -0.55), (0.9, -0.45), (0.45, -0.3), (0.15, -0.38), (0, -0.25)]
outline_pts = half + [(-x, z) for x, z in reversed(half)]
GOLD = emit_mat('gold', (1.0, 0.7, 0.15), 1.1)
shape('maskb', [(x * 1.06, z * 1.12 - 0.01) for x, z in outline_pts], GOLD, 0.02, MK)
shape('maskf', outline_pts, emit_mat('maskp', (0.5, 0.05, 0.55), 1.0), 0, MK)
for sx in (-1, 1):
    hole = [(sx * (0.95 + 0.48 * math.cos(a)), 0.02 + 0.24 * math.sin(a) + 0.08 * math.cos(a) * sx * -1) for a in [i / 30 * math.tau for i in range(30)]]
    shape(f'hole{sx}', hole, emit_mat(f'holem{sx}', (0.01, 0.0, 0.02)), -0.01, MK)
    stroke(f'holer{sx}', hole, GOLD, 0.03, -0.02, MK, cyclic=True)
    stroke(f'swirl{sx}', [(sx * (1.9 + 0.5 * math.sin(t * 0.5) * t / 9), 0.2 + 0.08 * t - 0.03 * t * math.cos(t * 0.6)) for t in range(10)], GOLD, 0.025, -0.02, MK, smooth=True)
stroke('maskrim', outline_pts, GOLD, 0.035, -0.02, MK, cyclic=True)
SEQ = []
for i in range(70):
    x, z = rng.uniform(-1.85, 1.85), rng.uniform(-0.5, 0.5)
    inside = abs(x) < 1.85 and z < 0.5 - 0.25 * abs(x) ** 2 / 3.4 and z > -0.5 + 0.12 * (1.9 - abs(x))
    if not inside or ((abs(x) - 0.95) ** 2 / 0.25 + (z - 0.02) ** 2 / 0.07) < 1.3: continue
    m = add_mat(f'sq{i}', PAL[i % len(PAL)] if i % 3 else (1.0, 0.95, 0.8), 1.0)
    keys(strength(m), [(f, 3.5 if (f + i * 3) % 9 < 2 else 0.6) for f in range(0, N, 3)])
    shape(f'sq{i}', circle_pts(x, z, rng.uniform(0.03, 0.05), 10), m, -0.03, MK)
GEM = add_mat('gem', (0.2, 1.0, 0.9), 2.5)
shape('gem', [(0, 0.48), (0.12, 0.3), (0, 0.12), (-0.12, 0.3)], GEM, -0.04, MK)
for f, sc in [(0, SC * 0.0), (F(0.06), SC * 1.08), (F(0.1), SC)] + sum([[(b - 1, SC), (b, SC * 1.1), (b + 3, SC)] for b in BEATS], []) + [(BOOM - 1, SC), (BOOM, SC * 1.16), (BOOM + 5, SC * 1.0)]:
    MK.scale = (sc,) * 3; MK.keyframe_insert('scale', frame=f)

# batidas: anéis de pulso
for i, b in enumerate(BEATS):
    shockwave(scr, PAL[i * 2 % len(PAL)], b, b + 10, 1.0, 6 + i, 0.25, 0.012, 1.0, y=0.4)
    burst(scr, 18, [PAL[(i * 2 + k) % len(PAL)] for k in range(3)], b, b + 12, dist=(2, 5), size=(0.02, 0.04), strength_=4.0, seed=20 + i, origin=(0, 0.4, 0.5), stretch=2.0)
shockwave(scr, (1.0, 0.8, 0.4), BOOM, BOOM + 13, 1.0, 13, 0.35, 0.018, 1.0, y=0.4)
glow(scr, 'flash', (1.0, 0.75, 0.85), 16, -1, [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 1, 0.22), (BOOM + 6, 0.06), (N - 1, 0.03)], 1.6)

# ---------- confete: dois canhões nos cantos de baixo ----------
CMAT = [emit_mat(f'cf{i}', c, 1.6) for i, c in enumerate(PAL + [(1.0, 1.0, 1.0)])]
XE = 6.5 if not PORTRAIT else 4.0
for i in range(170):
    side = -1 if i % 2 else 1
    ob = plane(f'cf{i}'); ob.data.materials.append(CMAT[i % len(CMAT)])
    w, h = rng.uniform(0.04, 0.07), rng.uniform(0.07, 0.13)
    vx = -side * rng.uniform(0.15, 0.55); vz = rng.uniform(0.55, 0.95); vd = rng.uniform(-0.2, 0.2)
    t0 = BOOM + rng.randint(0, 4); spin = (rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6))
    x, z, d = side * XE, -5.0, rng.uniform(-1, 3)
    for f in range(0, N):
        if f < t0:
            ob.scale = (0, 0, 0); ob.location = scr(x, z, d)
        else:
            u = f - t0
            vxx = vx * 0.92 ** u; vzz = vz * 0.9 ** u - 0.025 * u
            x += vxx; z += vzz; d += vd * 0.9 ** u
            ob.location = scr(x + 0.08 * math.sin(f * 0.7 + i), z, d); ob.scale = (w, h, 1)
            ob.rotation_euler = (math.pi / 2 + spin[0] * u, spin[1] * u, spin[2] * u)
        for pth in ('location', 'scale', 'rotation_euler'): ob.keyframe_insert(pth, frame=f)
# serpentinas que se desenrolam
for k in range(10):
    side = -1 if k % 2 else 1; x0 = side * rng.uniform(4.5, 7.5) if not PORTRAIT else side * rng.uniform(2.5, 4.2)
    pts = []; x, z = x0, -5.5; ang = math.pi / 2 + side * rng.uniform(0.2, 0.6)
    for j in range(60):
        ang += 0.35 * math.sin(j * 0.45 + k)
        x += math.cos(ang) * 0.22; z += math.sin(ang) * 0.22
        pts.append((x, z))
    sp = stroke(f'serp{k}', pts, emit_mat(f'sp{k}', PAL[k % len(PAL)], 1.4), 0.03, -0.5 + k * 0.3, smooth=True)
    cu = sp.data; cu.bevel_factor_mapping_end = 'SPLINE'
    t0 = BOOM + rng.randint(0, 3)
    for f, v in [(0, 0.0), (t0, 0.0), (t0 + 10, 0.85), (N - 1, 1.0)]:
        cu.bevel_factor_end = v; cu.keyframe_insert('bevel_factor_end', frame=f)
camera_move(cam, [(0, 0.0), (BOOM - 1, 0.9), (BOOM + 2, 0.4), (N - 1, 0.8)], shake=(BOOM, BOOM + 7, 0.08))
still_or_anim(s, OUT)
