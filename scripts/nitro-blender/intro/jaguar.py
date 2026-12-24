"""
Garra de Onça (Selva, lendária) — 1,9 s.
Mata fechada à noite; folhas balançam, olhos dourados se acendem entre elas,
estreitam, três garras rasgam a tela em diagonal e (≈70 %) a mata explode em
folhas voando, com um clarão dourado e pintas de onça.
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 57; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.75, 0.07, 6.0))
rng = random.Random(21)
cam = camera((0, -12, 0), (0, 0, 0), lens=34 if PORTRAIT else 40, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
EYES, NARROW, BOOM = F(0.16), F(0.46), F(0.7)
SL = [F(0.52), F(0.57), F(0.62)]

sky, sky_em = backdrop(scr, 16, [(0, (0.02, 0.06, 0.05)), (0.6, (0.004, 0.015, 0.012)), (1, (0.0, 0.004, 0.004))], size=44)
keys(sky_em.inputs['Strength'], [(0, 0.8), (BOOM - 1, 0.8), (BOOM + 1, 2.0), (N - 1, 1.2)])
glow(scr, 'moon', (0.4, 0.9, 0.7), 9, 15, [(0, 0.07), (N - 1, 0.1)], 2.0, y=3)

def leaf_pts(L, Wd, n=24, bend=0.0):
    out = []
    for i in range(n + 1):
        u = i / n; w = Wd * math.sin(math.pi * u) ** 0.8 * (1 - 0.3 * u)
        out.append((u * L, w + bend * u * u * L))
    for i in range(n, -1, -1):
        u = i / n; w = Wd * math.sin(math.pi * u) ** 0.8 * (1 - 0.3 * u)
        out.append((u * L, -w + bend * u * u * L))
    return out

GREENS = [(0.002, 0.012, 0.009), (0.004, 0.022, 0.015), (0.006, 0.036, 0.022), (0.01, 0.055, 0.03)]
VEIN = add_mat('vein', (0.25, 0.7, 0.45), 0.12)
leafmats = [emit_mat(f'lf{i}', c, 1.0) for i, c in enumerate(GREENS)]

def leaf(name, L, Wd, mat, depth, parent=None, loc=(0, 0), rot=0.0, bend=0.1, vein=True):
    root = empty(name, loc, depth, parent); root.rotation_euler = (0, -rot, 0)
    shape(name + 's', leaf_pts(L, Wd, bend=bend), mat, 0, root)
    if vein: stroke(name + 'v', [(u * L, bend * u * u * L) for u in (0.02, 0.35, 0.7, 0.95)], VEIN, 0.012, -0.01, root, smooth=True)
    return root

def frond(name, L, depth, mat, loc, rot, n=9, k=1.0):
    root = empty(name, loc, depth); root.rotation_euler = (0, -rot, 0)
    stroke(name + 'st', [(0, 0), (L * 0.5, 0.15 * L), (L, 0.1 * L)], mat, 0.03 * k, 0.01, root, smooth=True)
    for j in range(n):
        u = 0.15 + 0.8 * j / n; x = u * L; y = 0.15 * L * math.sin(math.pi * u)
        for sgn in (-1, 1):
            leaf(f'{name}l{j}{sgn}', 1.4 * k * (1 - 0.5 * u), 0.16 * k, mat, 0, root, (x, y), sgn * 1.0 + 0.3, 0.05, vein=False)
    return root

# camadas de mata (de trás para frente) que balançam com a brisa
plants = []
for layer, (depth, count, mi, sc) in enumerate([(12, 14, 1, 1.6), (8, 12, 2, 1.3), (4, 10, 2, 1.1), (1, 8, 3, 0.95)]):
    for i in range(count):
        side = -1 if i % 2 == 0 else 1
        x = side * rng.uniform(2.5, 9.5) * (1.2 if depth > 6 else 1.0)
        y = rng.uniform(-6, 5)
        rot = math.atan2(-y, -x) + rng.uniform(-0.6, 0.6) if abs(x) > 1 else rng.uniform(0, math.tau)
        if rng.random() < 0.45:
            ob = frond(f'fr{layer}_{i}', rng.uniform(3, 5) * sc, depth, leafmats[mi - (1 if rng.random() < 0.4 else 0)], (x, y), rot, k=sc)
        else:
            ob = leaf(f'lv{layer}_{i}', rng.uniform(2.6, 4.2) * sc, rng.uniform(0.6, 1.1) * sc, leafmats[mi], depth, None, (x, y), rot, rng.uniform(-0.15, 0.15))
        plants.append((ob, x, y, depth, rot))
        ph = rng.uniform(0, 6); amp = rng.uniform(0.03, 0.07)
        for f in range(0, BOOM + 1, 3):
            ob.rotation_euler = (0, -(rot + amp * math.sin(f * 0.22 + ph)), 0); ob.keyframe_insert('rotation_euler', frame=f)
        # explosão: voa para fora girando
        d = rng.uniform(5, 11) * (1.3 if depth < 3 else 1.0)
        out = (x + math.copysign(d, x) * 0.9, depth - rng.uniform(1, 6), y + rng.uniform(-1, 4))
        ob.keyframe_insert('location', frame=BOOM)
        ob.location = out; ob.keyframe_insert('location', frame=BOOM + rng.randint(8, 14))
        ob.rotation_euler = (rng.uniform(-1.5, 1.5), -(rot + rng.uniform(-2.5, 2.5)), rng.uniform(-1, 1)); ob.keyframe_insert('rotation_euler', frame=BOOM + 12)

# olhos da onça entre as folhas
EYE = add_mat('eye', (0.95, 0.75, 0.15), 0.0)
keys(strength(EYE), [(0, 0.0), (EYES - 1, 0.0), (EYES + 3, 5.0), (NARROW, 6.0), (SL[0], 9.0), (BOOM, 12.0), (BOOM + 2, 0.0)])
eyes = empty('eyes', (0, 0.6), 6.5); eyes.scale = (1.7, 1.7, 1.7)
for sx in (-1, 1):
    er = empty(f'e{sx}', (sx * 0.95, 0), 0, eyes); er.rotation_euler = (0, -sx * 0.22, 0)
    pts = [(math.cos(t) * 0.55, math.sin(t) * 0.3 * (1.0 if math.sin(t) > 0 else 0.75)) for t in [math.tau * i / 48 for i in range(48)]]
    shape(f'ew{sx}', pts, EYE, 0, er)
    shape(f'ep{sx}', [(0, -0.27), (0.08, 0), (0, 0.27), (-0.08, 0)], emit_mat(f'ep{sx}', (0, 0, 0)), -0.02, er)
    shape(f'eh{sx}', circle_pts(0, 0, 0.06, 12), emit_mat(f'eh{sx}', (1, 1, 0.9), 3.0), -0.03, er, loc=(0.18, 0.1))
    for f, v in [(0, 0.0), (EYES - 1, 0.0), (EYES + 3, 1.0), (F(0.3), 1.0), (F(0.31), 0.1), (F(0.33), 1.0), (NARROW - 2, 1.0), (NARROW + 2, 0.45), (BOOM, 0.45)]:
        er.scale = (1, 1, v); er.keyframe_insert('scale', frame=f)
for f, d in [(0, 7.5), (NARROW, 5.5), (SL[0], 4.5), (BOOM, 3.5)]:
    eyes.location = (0, d, 0.6); eyes.keyframe_insert('location', frame=f)
eyes.hide_render = False; eyes.keyframe_insert('hide_render', frame=BOOM)
for ch in eyes.children_recursive:
    ch.hide_render = False; ch.keyframe_insert('hide_render', frame=BOOM); ch.hide_render = True; ch.keyframe_insert('hide_render', frame=BOOM + 1)
glow(scr, 'eyeg', (1.0, 0.7, 0.15), 3.5, 6.4, [(0, 0.0), (EYES - 1, 0.0), (EYES + 3, 0.35), (NARROW, 0.4), (BOOM, 0.6), (BOOM + 2, 0.0)], 2.4, y=0.6)

# três garras: rasgos curvos que se desenham, deixando fenda dourada
SLASH = []
for k, t0 in enumerate(SL):
    root = empty(f'slash{k}', (-6.5 + k * 1.3, 4.5 - k * 0.2), 0.3); root.rotation_euler = (0, math.radians(38), 0)
    L = 11.5; pts = []
    for i in range(41):
        u = i / 40; w = 0.22 * math.sin(math.pi * u) ** 0.7
        pts.append((u * L, w + 0.5 * math.sin(math.pi * u)))
    for i in range(40, -1, -1):
        u = i / 40; w = 0.22 * math.sin(math.pi * u) ** 0.7
        pts.append((u * L, -w * 0.4 + 0.5 * math.sin(math.pi * u)))
    m = add_mat(f'sl{k}', (1.0, 0.75, 0.3), 0.0)
    cut = shape(f'sl{k}', pts, m, 0, root)
    core_pts = [(x, (y - 0.5 * math.sin(math.pi * x / L)) * 0.35 + 0.5 * math.sin(math.pi * x / L)) for x, y in pts]
    shape(f'slc{k}', core_pts, add_mat(f'slc{k}', (1, 1, 0.9), 0.0), -0.01, root)
    for mm, pk in [(m, 2.4), (bpy.data.materials[f'slc{k}'], 4.5)]:
        keys(strength(mm), [(0, 0.0), (t0 - 1, 0.0), (t0, pk * 1.4), (t0 + 4, pk), (BOOM, pk), (BOOM + 6, 0.0)])
    for f, v in [(0, 0.0), (t0 - 1, 0.0), (t0 + 3, 1.0)]:
        root.scale = (v, 1, 1 if v else 0.0); root.keyframe_insert('scale', frame=f)
    burst(scr, 14, [(1.0, 0.8, 0.35), (1, 1, 0.8)], t0, t0 + 10, dist=(1.5, 4), size=(0.02, 0.04), strength_=7.0, seed=40 + k,
          origin=scr(-6.5 + k * 1.3 + 4.5, 4.5 - k * 0.2 - 3.4, 0.2), stretch=2.5, gravity=3.0)
    glow(scr, f'slg{k}', (1.0, 0.6, 0.2), 6, 0.4, [(0, 0.0), (t0 - 1, 0.0), (t0, 0.35), (t0 + 5, 0.06), (BOOM + 4, 0.0)], 2.2, x=-2 + k * 1.3, y=0.5)

# explosão: clarão dourado, pintas de onça e folhinhas voando
glow(scr, 'flash', (1.0, 0.75, 0.3), 16, 2, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 0.8), (BOOM + 4, 0.2), (N - 1, 0.06)], 1.8)
shockwave(scr, (1.0, 0.75, 0.3), BOOM, BOOM + 11, 0.5, 11, 3.5, 0.04, 1.5)
SPOT = emit_mat('spot', (0.03, 0.015, 0.005), 1.0); SPOTF = emit_mat('spotf', (0.6, 0.32, 0.06), 1.0)
for i in range(26):
    a = rng.uniform(0, math.tau); d = rng.uniform(4, 10)
    root = empty(f'ros{i}', (0, 0), 1.5)
    r = rng.uniform(0.18, 0.32)
    for j in range(5):
        a0 = j / 5 * math.tau + rng.uniform(0, 0.3)
        stroke(f'rs{i}{j}', circle_pts(0, 0, r, 8, a0, a0 + rng.uniform(0.75, 1.0)), SPOT, r * 0.24, -0.01, root)
    shape(f'rc{i}', circle_pts(0, 0, r * 0.72, 16), SPOTF, 0.01, root)
    for f, sc, pos in [(0, 0, (0, 1.5, 0)), (BOOM, 0, (0, 1.5, 0)), (BOOM + 1, 0.4, (0, 1.5, 0)), (BOOM + 12, 1.0, (math.cos(a) * d, rng.uniform(-3, 1), math.sin(a) * d * 0.7))]:
        root.scale = (sc, sc, sc); root.location = pos; root.keyframe_insert('scale', frame=f); root.keyframe_insert('location', frame=f)
    root.rotation_euler = (0, rng.uniform(0, 3), 0); root.keyframe_insert('rotation_euler', frame=BOOM)
    root.rotation_euler = (0, rng.uniform(3, 7), 0); root.keyframe_insert('rotation_euler', frame=N - 1)
for i in range(40):
    a = rng.uniform(0, math.tau); d = rng.uniform(5, 12)
    lv = leaf(f'fly{i}', rng.uniform(0.5, 0.9), rng.uniform(0.15, 0.25), leafmats[rng.randint(2, 3)], 1.0, None, (0, 0), a, 0.1)
    for f, sc, pos in [(0, 0, (0, 1, 0)), (BOOM, 0, (0, 1, 0)), (BOOM + 1, 0.6, (0, 1, 0)), (BOOM + rng.randint(10, 16), 1.2, (math.cos(a) * d, rng.uniform(-6, 0), math.sin(a) * d * 0.7))]:
        lv.scale = (sc, sc, sc); lv.location = pos; lv.keyframe_insert('scale', frame=f); lv.keyframe_insert('location', frame=f)
    lv.keyframe_insert('rotation_euler', frame=BOOM); lv.rotation_euler = (rng.uniform(-3, 3), -a + rng.uniform(-4, 4), rng.uniform(-2, 2)); lv.keyframe_insert('rotation_euler', frame=N - 1)
burst(scr, 50, [(1.0, 0.85, 0.4), (0.6, 1.0, 0.6)], BOOM, N - 1, dist=(4, 11), size=(0.02, 0.05), strength_=5.0, seed=9, stretch=3.0)

camera_move(cam, [(0, 0.0), (NARROW, 1.2), (BOOM, 2.0), (N - 1, 2.8)], shake=(SL[0], BOOM + 9, 0.15))
still_or_anim(s, OUT)
