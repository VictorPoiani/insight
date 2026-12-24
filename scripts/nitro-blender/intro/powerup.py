"""
Transformação (Animes, lendária) — 2,3 s.
Planalto rochoso ao anoitecer; o guerreiro em silhueta concentra poder: a aura
dourada sobe em labaredas, raios azuis estalam, pedras flutuam, o chão racha e a
tela treme cada vez mais até (≈70 %) explodir num pilar de luz.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 69; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.75, 0.07, 6.5))
rng = random.Random(12)
cam = camera((0, -12, 0.3), (0, 0, 0.3), lens=34 if PORTRAIT else 38, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.3))
AURA0, CHARGE, PILLAR, BOOM = F(0.1), F(0.4), F(0.62), F(0.7)
GROUND = -2.6

sky, sky_em = backdrop(scr, 16, [(0, (0.18, 0.06, 0.12)), (0.5, (0.05, 0.02, 0.08)), (1, (0.01, 0.005, 0.03))], size=46, center=(0, -1))
keys(sky_em.inputs['Strength'], [(0, 0.8), (CHARGE, 0.5), (PILLAR, 0.4), (BOOM + 1, 1.6), (N - 1, 1.2)])
# montanhas e chão
for k, (yb, col, d) in enumerate([(-1.2, (0.03, 0.012, 0.03), 12), (-2.0, (0.015, 0.006, 0.015), 9)]):
    r = random.Random(k + 4); pts = [(-16, -12)]
    for i in range(33): pts.append((-16 + i, yb + (1.2 - k * 0.6) * abs(math.sin(i * 0.5 + k)) + r.uniform(-0.2, 0.2)))
    pts.append((16, -12)); shape(f'mt{k}', pts, emit_mat(f'mt{k}', col), d)
shape('ground', [(-20, GROUND), (20, GROUND), (20, -12), (-20, -12)], emit_mat('gnd', (0.03, 0.015, 0.02)), 2.0)
CRACK = add_mat('crack', (1.0, 0.75, 0.2), 0.0)
keys(strength(CRACK), [(0, 0.0), (CHARGE, 0.0), (CHARGE + 6, 3.0), (BOOM, 8.0), (N - 1, 2.0)])
for k in range(9):
    a = (k / 9) * math.pi + rng.uniform(-0.1, 0.1); pts = [(0, GROUND - 0.02)]; p = Vector((0, GROUND - 0.02))
    for j in range(6):
        p = p + Vector((math.cos(a) * rng.uniform(0.4, 0.9), -abs(math.sin(a)) * rng.uniform(0.05, 0.25))); a += rng.uniform(-0.3, 0.3); pts.append(tuple(p))
    c = stroke(f'cr{k}', pts, CRACK, 0.02, 1.95)
    t = CHARGE + k
    for f, v in [(0, 0.0), (t, 0.0), (t + 8, 1.0)]:
        c.scale = (v, 1, v); c.keyframe_insert('scale', frame=f)

# aura (fluxo polar alongado para cima)
AUR = [(0.0, (0.0, 0.0, 0.0, 0.0)), (0.2, (0.6, 0.2, 0.0, 0.7)), (0.45, (1.0, 0.6, 0.05, 1.0)), (0.75, (1.0, 0.88, 0.35, 1.0)), (1.0, (1.0, 1.0, 0.85, 1.0))]
auras = []
for k, (r0, r1, ka, sc, st) in enumerate([(0.8, 2.6, 3.0, 1.3, 1.5), (1.0, 3.6, 5.0, 1.7, 1.2)]):
    m, g = polar_fire(f'aura{k}', r0, r1, AUR, [(0, k * 4), (N - 1, k * 4 + 4.5)], [(0, 0), (N - 1, 5.0)], k_ang=ka, k_rad=2.0, strength_=st, edge=0.45, scale=sc)
    d = disc(f'aura{k}', r0 * 0.6, r1 * 1.05, 160); d.rotation_euler = (math.pi / 2, 0, 0); d.data.materials.append(m)
    root = empty(f'aurar{k}', (0, -0.3), 0.5 + k * 0.05); d.parent = root
    for f, sx, sz in [(0, 0.2, 0.2), (AURA0, 0.5, 0.7), (CHARGE, 0.95, 1.5), (PILLAR, 1.15, 1.9), (BOOM, 1.5, 2.6), (N - 1, 2.4, 3.6)]:
        root.scale = (sx, 1, sz); root.keyframe_insert('scale', frame=f)
    keys(g.inputs[1], [(0, 0.0), (AURA0 - 2, 0.0), (AURA0 + 4, 0.75), (CHARGE, 0.95), (PILLAR, 1.1), (BOOM, 1.3), (BOOM + 8, 0.6), (N - 1, 0.35)])
    auras.append(root)
glow(scr, 'auraglow', (1.0, 0.7, 0.2), 4, 0.8, [(0, 0.0), (AURA0, 0.2), (CHARGE, 0.35), (PILLAR, 0.5), (BOOM, 1.2), (BOOM + 6, 0.3), (N - 1, 0.2)], 2.0, y=-0.6)

# guerreiro em silhueta (cabelo espetado, punhos cerrados)
hero = empty('hero', (0, GROUND), 0.3)
HB = emit_mat('hero', (0.005, 0.003, 0.006))
RIMH = add_mat('rimh', (1.0, 0.85, 0.4), 0.0)
keys(strength(RIMH), [(0, 0.0), (AURA0, 1.0), (CHARGE, 2.0), (BOOM, 5.0), (BOOM + 3, 0.0)])
parts = [[(-0.75, 0), (-0.45, 1.5), (-0.55, 2.6), (0.55, 2.6), (0.45, 1.5), (0.75, 0), (0.35, 0), (0.0, 1.3), (-0.35, 0)],
         [(-0.55, 2.55), (-0.85, 3.55), (0.85, 3.55), (0.55, 2.55)],
         [(-0.85, 3.5), (-1.3, 2.5), (-1.05, 1.9), (-0.85, 1.95), (-0.95, 2.45), (-0.6, 3.1)],
         [(0.85, 3.5), (1.3, 2.5), (1.05, 1.9), (0.85, 1.95), (0.95, 2.45), (0.6, 3.1)],
         circle_pts(-1.0, 1.82, 0.2, 16), circle_pts(1.0, 1.82, 0.2, 16),
         circle_pts(0, 3.95, 0.36, 24),
         [(-0.35, 4.05), (-0.95, 4.4), (-0.45, 4.25), (-0.75, 4.95), (-0.2, 4.4), (0.0, 5.25), (0.2, 4.4), (0.75, 4.95), (0.45, 4.25), (0.95, 4.4), (0.35, 4.05)]]
for k, p in enumerate(parts):
    shape(f'h{k}', p, HB, 0, hero)
hero.scale = (0.72, 0.72, 0.72)
# cabelo sobe/espeta no auge
for f in range(0, N, 2):
    j = 0.0 if f < CHARGE else 0.02 + 0.04 * (f - CHARGE) / (BOOM - CHARGE) if f < BOOM else 0.0
    hero.location = (rng.uniform(-j, j), 0.3, GROUND + rng.uniform(-j, j) + (0.08 if f > PILLAR else 0)); hero.keyframe_insert('location', frame=f)
# olhos acendem
EYE = add_mat('heye', (0.3, 0.9, 1.0), 0.0)
for sx in (-1, 1): shape(f'he{sx}', [(sx * 0.1 - 0.07, 3.95), (sx * 0.1 + 0.07, 3.98), (sx * 0.1 + 0.05, 3.92)], EYE, -0.02, hero)
keys(strength(EYE), [(0, 0.0), (CHARGE - 1, 0.0), (CHARGE, 12.0), (BOOM, 15.0), (BOOM + 3, 0.0)])

# raios estalando em volta
def arc(seed, t, x0, z0, x1, z1, depth=0.2):
    r = random.Random(seed); pts = []
    for i in range(9):
        u = i / 8; pts.append((x0 + (x1 - x0) * u + r.uniform(-0.25, 0.25) * math.sin(math.pi * u), z0 + (z1 - z0) * u + r.uniform(-0.25, 0.25) * math.sin(math.pi * u)))
    m = add_mat(f'arc{seed}', (0.55, 0.8, 1.0), 0.0); stroke(f'arc{seed}', pts, m, 0.018, depth)
    keys(strength(m), [(0, 0.0), (t - 1, 0.0), (t, 9.0), (t + 1, 2.0), (t + 2, 7.0), (t + 4, 0.0)])
for i in range(26):
    t = rng.randint(AURA0 + 4, BOOM - 1)
    if rng.random() < 0.5 and t < CHARGE: t = rng.randint(CHARGE, BOOM - 1)
    a = rng.uniform(0, math.tau); r0 = rng.uniform(0.6, 1.4); r1 = r0 + rng.uniform(0.6, 1.6)
    arc(i, t, math.cos(a) * r0, -0.4 + math.sin(a) * r0 * 1.5, math.cos(a + rng.uniform(-0.6, 0.6)) * r1, -0.4 + math.sin(a) * r1 * 1.5, rng.choice([0.2, 0.6]))

# pedras flutuando
ROCK = toon_mat('rock', (0.12, 0.08, 0.1), 0.5, rim=(1.0, 0.7, 0.3))
rocks = []
for i in range(18):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.12, 0.35)); rk = bpy.context.active_object
    for v in rk.data.vertices: v.co *= rng.uniform(0.75, 1.25)
    rk.data.materials.append(ROCK)
    x = rng.choice([-1, 1]) * rng.uniform(0.9, 5.5); d = rng.uniform(-1.5, 3); t0 = rng.randint(AURA0, CHARGE + 6); h = rng.uniform(1.2, 4.0)
    for f, z, rot in [(0, GROUND + 0.1, 0), (t0, GROUND + 0.1, 0), (BOOM - 1, GROUND + h, rng.uniform(1, 3))]:
        rk.location = (x, d, z); rk.rotation_euler = (rot, rot * 0.7, rot * 0.3); rk.keyframe_insert('location', frame=f); rk.keyframe_insert('rotation_euler', frame=f)
    rk.location = (x * 3.2, d - rng.uniform(1, 5), GROUND + h + rng.uniform(1, 4)); rk.rotation_euler = (6, 4, 2)
    rk.keyframe_insert('location', frame=BOOM + 12); rk.keyframe_insert('rotation_euler', frame=BOOM + 12)
    rk.scale = (0, 0, 0); rk.keyframe_insert('scale', frame=0); rk.keyframe_insert('scale', frame=t0 - 1)
    rk.scale = (1, 1, 1); rk.keyframe_insert('scale', frame=t0 + 2)
# poeira girando na base
DUST = add_mat('dust', (0.9, 0.6, 0.3), 0.0)
keys(strength(DUST), [(0, 0.0), (AURA0, 0.5), (CHARGE, 1.0), (BOOM, 1.5), (BOOM + 8, 0.0)])
for i in range(40):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.02, 0.05)); p = bpy.context.active_object; p.data.materials.append(DUST)
    a0 = rng.uniform(0, math.tau); R = rng.uniform(1.0, 3.2); hz = rng.uniform(0, 0.8)
    for f in range(0, N, 3):
        a = a0 + f * 0.25; p.location = (math.cos(a) * R, math.sin(a) * R * 0.4 + 0.5, GROUND + hz + f * 0.01); p.keyframe_insert('location', frame=f)

# pilar e explosão
PIL = add_mat('pillar', (1.0, 0.85, 0.45), 0.0)
pil = mesh_obj('pillar', [(-0.5, 0, GROUND), (0.5, 0, GROUND), (1.5, 0, 12), (-1.5, 0, 12)], [(0, 1, 2, 3)]); pil.data.materials.append(PIL); pil.location.y = 0.45
keys(strength(PIL), [(0, 0.0), (PILLAR - 1, 0.0), (PILLAR + 1, 2.0), (BOOM, 3.0), (BOOM + 8, 0.5), (N - 1, 0.15)])
for f, sx in [(PILLAR - 1, 0.05), (PILLAR + 2, 0.5), (BOOM, 0.8), (BOOM + 4, 1.6), (N - 1, 2.0)]:
    pil.scale = (sx, 1, 1); pil.keyframe_insert('scale', frame=f)
glow(scr, 'flash', (1.0, 0.85, 0.5), 16, -1, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 0.55), (BOOM + 4, 0.18), (N - 1, 0.06)], 1.8, y=0.0)
shockwave(scr, (1.0, 0.8, 0.35), BOOM, BOOM + 12, 0.6, 12, 3.0, 0.035, 0.0, y=GROUND + 1.0, tilt=None)
shockwave(scr, (0.6, 0.85, 1.0), BOOM + 2, BOOM + 15, 0.5, 9, 1.8, 0.02, 0.1, y=GROUND + 1.0)
burst(scr, 70, [(1.0, 0.85, 0.4), (0.6, 0.85, 1.0), (1, 1, 1)], BOOM, N - 1, dist=(4, 11), size=(0.02, 0.045), strength_=6.0, seed=2, origin=scr(0, 0, 0), stretch=3.0)

# câmera: aproxima e treme cada vez mais
camera_move(cam, [(0, 0.0), (CHARGE, 1.0), (PILLAR, 1.8), (BOOM, 1.0), (N - 1, 0.2)], shake=(CHARGE, BOOM + 10, 0.12))
rs = random.Random(1)
for f in range(AURA0, BOOM + 10, 1):
    u = (f - AURA0) / (BOOM - AURA0); a = 0.03 + 0.13 * min(1, u) ** 2 if f < BOOM else 0.2 * (1 - (f - BOOM) / 10)
    cam.rotation_euler.y = rs.uniform(-a, a) * 0.25; cam.keyframe_insert('rotation_euler', index=1, frame=f)
still_or_anim(s, OUT)
