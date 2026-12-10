"""
Conto de Fadas (Princesas, épica) — 2,3 s.
Crepúsculo rosa-lilás; uma fada de luz bate as asinhas e traça uma espiral de
brilho que sobe pela tela; o castelo emerge das nuvens, as janelas acendem uma a
uma e (≈70 %) tudo floresce em flores, pétalas e purpurina.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 69; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.75, 0.07, 6.5))
rng = random.Random(17)
cam = camera((0, -12, 0), (0, 0, 0), lens=34 if PORTRAIT else 40, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
TRAIL0, TRAIL1, RISE0, RISE1, BOOM = F(0.04), F(0.6), F(0.3), F(0.58), F(0.7)

sky, sky_em = backdrop(scr, 16, [(0, (0.55, 0.25, 0.45)), (0.45, (0.2, 0.1, 0.35)), (1, (0.04, 0.03, 0.12))], size=46, center=(0, -3))
keys(sky_em.inputs['Strength'], [(0, 0.8), (BOOM - 1, 1.0), (BOOM + 1, 1.6), (N - 1, 1.3)])
starfield(scr, 120, depth=(10, 14), spread=12, colors=((1, 0.9, 1), (1, 0.85, 0.7)), size=(0.006, 0.018), strength_=2.0, seed=4, twinkle=True)
glow(scr, 'moon', (1.0, 0.85, 0.95), 1.0, 12, [(0, 0.9), (N - 1, 1.0)], 3.0, x=4.8, y=3.4)
shape('moondisc', circle_pts(0, 0, 0.42, 48), emit_mat('moond', (1.0, 0.95, 0.9), 2.0), 12, None, loc=(4.8, 3.4))

# nuvens fofas (círculos sobrepostos) em dois planos
CL = [emit_mat('cl0', (0.55, 0.32, 0.55)), emit_mat('cl1', (0.75, 0.48, 0.68)), emit_mat('cl2', (0.95, 0.72, 0.85))]
def cloud(name, x, y, depth, k, mat, hi):
    root = empty(name, (x, y), depth)
    r = random.Random(len(name))
    for i in range(7):
        cx = (i - 3) * 0.55 * k; cr = (0.6 + 0.4 * math.sin(i / 6 * math.pi)) * k * r.uniform(0.85, 1.1)
        shape(f'{name}{i}', circle_pts(cx, cr * 0.5, cr, 32), mat, 0, root)
        shape(f'{name}h{i}', circle_pts(cx - cr * 0.15, cr * 0.65, cr * 0.75, 32), hi, -0.01, root)
    return root
clouds = []
shape('fogfar', [(-30, -3.25), (30, -3.25), (30, -20), (-30, -20)], CL[0], 6.3)
shape('fognear', [(-30, -4.1), (30, -4.1), (30, -20), (-30, -20)], CL[1], 2.6)
for k, (x, y, d, sc, m, h) in enumerate([(-5.5, -3.3, 6, 1.2, CL[0], CL[1]), (5.0, -3.6, 6, 1.3, CL[0], CL[1]), (0.0, -3.9, 6.2, 1.4, CL[0], CL[1]),
                                          (-3.0, -4.2, 2.5, 1.0, CL[1], CL[2]), (3.8, -4.3, 2.4, 1.1, CL[1], CL[2])]):
    c = cloud(f'cl{k}', x, y, d, sc, m, h)
    for f, dx in [(0, 0), (N - 1, (0.6 if k % 2 else -0.6))]:
        c.location = (x + dx, d, y); c.keyframe_insert('location', frame=f)

# castelo
castle = empty('castle', (0, -6.5), 5)
WALL = emit_mat('wall', (0.62, 0.45, 0.75)); WALL2 = emit_mat('wall2', (0.42, 0.28, 0.6)); ROOF = emit_mat('roof', (0.3, 0.08, 0.42))
TRIM = add_mat('trim', (1.0, 0.85, 0.5), 1.2)
WIN = [add_mat(f'win{i}', (1.0, 0.8, 0.35), 0.0) for i in range(9)]
def tower(name, x, w, h, roof_h, mat, wins, depth=0.0, base=0.0):
    shape(name, [(x - w, base), (x + w, base), (x + w, h), (x - w, h)], mat, depth, castle)
    shape(name + 'r', [(x - w * 1.25, h), (x + w * 1.25, h), (x, h + roof_h)], ROOF, depth - 0.01, castle)
    stroke(name + 't', [(x - w * 1.25, h), (x + w * 1.25, h)], TRIM, 0.03, depth - 0.02, castle)
    stroke(name + 'f', [(x, h + roof_h), (x, h + roof_h + 0.45)], TRIM, 0.015, depth - 0.02, castle)
    flag = shape(name + 'fl', [(x, h + roof_h + 0.45), (x + 0.4, h + roof_h + 0.35), (x, h + roof_h + 0.25)], emit_mat(name + 'flm', (1.0, 0.45, 0.65), 1.5), depth - 0.02, castle)
    for j, (wx, wz) in enumerate(wins):
        wm = WIN[(hash(name) + j) % len(WIN)]
        shape(f'{name}w{j}', [(x + wx - 0.11, wz), (x + wx + 0.11, wz), (x + wx + 0.11, wz + 0.32), (x + wx, wz + 0.42), (x + wx - 0.11, wz + 0.32)], wm, depth - 0.015, castle)
tower('tL2', -2.6, 0.45, 3.6, 1.3, WALL2, [(0, 2.6)], 0.2)
tower('tR2', 2.6, 0.45, 3.4, 1.2, WALL2, [(0, 2.4)], 0.2)
shape('keep', [(-1.9, 0), (1.9, 0), (1.9, 3.0), (-1.9, 3.0)], WALL, 0.1, castle)
for i in range(8):
    x = -1.9 + i * 0.5
    shape(f'cren{i}', [(x, 3.0), (x + 0.28, 3.0), (x + 0.28, 3.25), (x, 3.25)], WALL, 0.1, castle)
shape('gate', [(-0.45, 0), (0.45, 0), (0.45, 0.9)] + [(math.cos(a) * 0.45, 0.9 + math.sin(a) * 0.45) for a in [i / 12 * math.pi for i in range(13)]] + [(-0.45, 0.9)], ROOF, 0.09, castle)
tower('tC', 0, 0.55, 4.7, 1.8, WALL, [(0, 3.6), (0, 2.4)], 0.0, 2.8)
tower('tL', -1.6, 0.4, 3.9, 1.3, WALL, [(0, 3.0)], 0.05, 2.5)
tower('tR', 1.6, 0.4, 3.8, 1.3, WALL, [(0, 2.9)], 0.05, 2.5)
for j, x in enumerate((-1.2, -0.6, 0.6, 1.2)):
    shape(f'kw{j}', [(x - 0.1, 1.6), (x + 0.1, 1.6), (x + 0.1, 1.95), (x, 2.05), (x - 0.1, 1.95)], WIN[j + 4], 0.08, castle)
for f, z, sc in [(0, -9.0, 0.85), (RISE0, -9.0, 0.85), (RISE1, -2.9, 1.0), (RISE1 + 3, -2.75, 1.0), (RISE1 + 6, -2.85, 1.0), (N - 1, -2.85, 1.02)]:
    castle.location = (0, 5, z); castle.scale = (sc, sc, sc); castle.keyframe_insert('location', frame=f); castle.keyframe_insert('scale', frame=f)
for i, m in enumerate(WIN):
    t = RISE1 - 4 + i * 1
    keys(strength(m), [(0, 0.0), (t, 0.0), (t + 2, 4.0), (BOOM, 5.0), (N - 1, 3.0)])
glow(scr, 'castleg', (1.0, 0.7, 0.9), 5, 5.2, [(0, 0.0), (RISE0, 0.0), (RISE1, 0.12), (BOOM, 0.2), (N - 1, 0.12)], 2.2, y=0.2)

# trajeto da fada: espiral que sobe envolvendo o castelo
path = []
for i in range(121):
    u = i / 120; a = -math.pi * 0.9 + u * math.tau * 1.7
    r = 4.2 * (1 - 0.55 * u); path.append(Vector((math.cos(a) * r, -0.5 - 1.6 * math.sin(a) * (1 - u), -3.4 + 5.6 * u)))
def fpos(u):
    i = min(119, int(u * 120)); t = u * 120 - i
    return path[i].lerp(path[i + 1], t)
cu = bpy.data.curves.new('trail', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.035; cu.bevel_resolution = 3
sp = cu.splines.new('NURBS'); sp.points.add(len(path) - 1); sp.order_u = 3; sp.use_endpoint_u = True
for pt, p in zip(sp.points, path): pt.co = (*p, 1)
tr = link(bpy.data.objects.new('trail', cu)); TM = add_mat('trail', (1.0, 0.75, 0.9), 0.0); cu.materials.append(TM)
keys(strength(TM), [(0, 0.0), (TRAIL0, 3.0), (TRAIL1, 3.5), (BOOM, 3.5), (BOOM + 6, 1.0), (N - 1, 0.4)])
def ease_u(f):
    t = max(0.0, min(1.0, (f - TRAIL0) / (TRAIL1 - TRAIL0))); return ease(t, 'inout')
for f in range(0, N, 2):
    u = ease_u(f)
    cu.bevel_factor_end = u; cu.keyframe_insert('bevel_factor_end', frame=f)
    cu.bevel_factor_start = max(0.0, u - 0.45) if f < BOOM else min(1.0, u - 0.45 + (f - BOOM) / 15); cu.keyframe_insert('bevel_factor_start', frame=f)
# a fada
fairy = empty('fairy', (0, 0), 0)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.09, segments=16, ring_count=8); core = bpy.context.active_object; core.parent = fairy
core.data.materials.append(emit_mat('fcore', (1, 1, 1), 12.0))
WG = add_mat('wing', (0.75, 0.9, 1.0), 1.4)
wings = []
for sg in (-1, 1):
    for k, (L, Wd, a0) in enumerate([(0.42, 0.22, 0.55), (0.3, 0.15, -0.45)]):
        w = empty(f'w{sg}{k}', (0, 0), 0.01, fairy)
        pts = [(math.cos(t) * L * 0.5 + L * 0.5, math.sin(t) * Wd) for t in [math.tau * i / 24 for i in range(24)]]
        shape(f'wg{sg}{k}', pts, WG, 0, w); w.rotation_euler = (0, -(a0 if sg > 0 else math.pi - a0), 0)
        wings.append((w, sg))
for f in range(0, N):
    flap = 0.25 + 0.75 * abs(math.sin(f * 1.3))
    for w, sg in wings:
        w.scale = (flap, 1, 1); w.keyframe_insert('scale', frame=f)
for f in range(0, N, 1):
    u = ease_u(f); p = fpos(u) + Vector((0, 0, 0.06 * math.sin(f * 0.9)))
    fairy.location = p; fairy.keyframe_insert('location', frame=f)
glow(scr, 'fglow', (1.0, 0.8, 0.95), 1.0, 0, [(0, 1.2), (N - 1, 1.2)], 2.4)
fg = bpy.data.objects['fglow']; fg.parent = fairy; fg.location = (0, 0.02, 0)
# brilhos deixados no caminho
def star_pts(R, r, n=4):
    return [((R if i % 2 == 0 else r) * math.cos(i * math.pi / n), (R if i % 2 == 0 else r) * math.sin(i * math.pi / n)) for i in range(2 * n)]
for i in range(70):
    u = rng.uniform(0.02, 0.98); p = fpos(u) + Vector((rng.uniform(-0.3, 0.3), rng.uniform(-0.2, 0.2), rng.uniform(-0.3, 0.3)))
    t = TRAIL0 + round(ease_inv := 0) if False else None
    # quadro em que a fada passa por u
    tf = next((f for f in range(N) if ease_u(f) >= u), TRAIL1)
    col = [(1.0, 0.85, 0.5), (1.0, 0.6, 0.85), (0.7, 0.9, 1.0)][i % 3]
    m = add_mat(f'gl{i}', col, 0.0)
    g = shape(f'gl{i}', star_pts(rng.uniform(0.06, 0.14), 0.02), m, 0, None, loc=(p.x, p.z)); g.location.y = p.y
    keys(strength(m), [(0, 0.0), (tf, 0.0), (tf + 1, 7.0), (tf + rng.randint(8, 16), 0.0)])
    g.keyframe_insert('location', frame=tf)
    g.location.z -= rng.uniform(0.3, 0.8); g.keyframe_insert('location', frame=tf + 16)

# florescer
FLC = [(1.0, 0.18, 0.45), (1.0, 0.55, 0.7), (1.0, 0.75, 0.2), (0.55, 0.3, 1.0)]
fm = [emit_mat(f'fl{i}', c, 1.0) for i, c in enumerate(FLC)]
cmid = emit_mat('flmid', (1.0, 0.85, 0.3), 2.0)
def flower(name, r, mat):
    root = empty(name, (0, 0), 0)
    for k in range(5):
        a = k / 5 * math.tau
        shape(f'{name}p{k}', circle_pts(math.cos(a) * r * 0.55, math.sin(a) * r * 0.55, r * 0.5, 16), mat, 0, root)
    shape(f'{name}c', circle_pts(0, 0, r * 0.28, 16), cmid, -0.01, root)
    return root
for i in range(46):
    a = rng.uniform(0, math.tau); d = rng.uniform(1.0, 7.0)
    x, z = math.cos(a) * d * 1.2, math.sin(a) * d * 0.75 + 0.5
    dep = rng.uniform(-2, 3)
    fl = flower(f'flw{i}', rng.uniform(0.18, 0.45), fm[i % 4])
    t = BOOM + int(d * 1.2) + rng.randint(0, 2)
    for f, sc, rot in [(0, 0, 0), (t - 1, 0, 0), (t + 3, 1.2, 1.0), (t + 5, 1.0, 1.3), (N - 1, 1.0, 2.0)]:
        fl.location = (x, dep, z); fl.scale = (sc, sc, sc); fl.rotation_euler = (0, rot, 0)
        fl.keyframe_insert('scale', frame=f); fl.keyframe_insert('rotation_euler', frame=f)
    fl.keyframe_insert('location', frame=0)
# pétalas voando
for i in range(60):
    m = fm[i % 4]; p = shape(f'pet{i}', [(0, 0), (0.09, 0.06), (0.16, 0), (0.09, -0.06)], m, 0)
    a = rng.uniform(0, math.tau); d = rng.uniform(4, 10)
    for f, pos, sc in [(0, (0, 0, 0.3), 0), (BOOM - 1, (0, 0, 0.3), 0), (BOOM, (0, 0, 0.3), 1.6), (N - 1, (math.cos(a) * d, rng.uniform(-3, 1), math.sin(a) * d * 0.7 - 1.0), 1.6)]:
        p.location = pos; p.scale = (sc, sc, sc); p.keyframe_insert('location', frame=f); p.keyframe_insert('scale', frame=f)
    p.rotation_euler = (math.pi / 2, 0, 0); p.keyframe_insert('rotation_euler', frame=BOOM)
    p.rotation_euler = (math.pi / 2 + rng.uniform(-3, 3), rng.uniform(-6, 6), 0); p.keyframe_insert('rotation_euler', frame=N - 1)
glow(scr, 'flash', (1.0, 0.75, 0.95), 15, 1.5, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 0.3), (BOOM + 4, 0.1), (N - 1, 0.04)], 2.0, y=0.5)
shockwave(scr, (1.0, 0.7, 0.9), BOOM, BOOM + 13, 0.5, 11, 2.2, 0.025, 0.5, y=0.6)
burst(scr, 60, [(1.0, 0.9, 0.6), (1.0, 0.7, 0.9), (0.8, 0.9, 1.0)], BOOM, N - 1, dist=(3, 9), size=(0.015, 0.035), strength_=6.0, seed=3, origin=scr(0, 2.3, 0), stretch=2.0, gravity=1.0)

camera_move(cam, [(0, 0.0), (RISE1, 1.2), (BOOM, 1.6), (N - 1, 2.2)], shake=(BOOM, BOOM + 6, 0.06))
still_or_anim(s, OUT)
