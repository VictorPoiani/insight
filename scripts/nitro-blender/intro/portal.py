"""
Portal Infernal (Infernal, lendária) — 2,0 s.
Brasas em espiral sugadas para um núcleo incandescente; um círculo de runas
acende, o anel de fogo nasce, ferve e se abre engolindo a tela.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 60; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.95, 0.08, 6.0))
rng = random.Random(66)
cam = camera((0, -12, 0.8), (0, 0, 0), lens=55 if PORTRAIT else 50, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
OPEN = F(0.68)

FIRE = [(0.0, (0.05, 0.0, 0.0, 0.0)), (0.18, (0.35, 0.02, 0.0, 0.85)), (0.42, (0.95, 0.18, 0.02, 1)),
        (0.7, (1.0, 0.55, 0.08, 1)), (0.9, (1.0, 0.88, 0.45, 1)), (1.0, (1.0, 1.0, 0.9, 1))]

# fundo: preto avermelhado com brasa no centro
backdrop(scr, 12, [(0, (0.05, 0.005, 0.0)), (0.3, (0.012, 0.001, 0.0)), (1, (0.0, 0.0, 0.0))], size=30,
         keys_=[(0, 0.4), (F(0.4), 1.0), (OPEN, 1.4), (N - 1, 1.0)])
# fumaça quente em camadas (parallax e rotação lenta)
for i in range(7):
    m, g = billboard_mat(f'smoke{i}', (0.3, 0.05, 0.01), noise={'scale': 1.6, 'detail': 6, 'w': [(0, i), (N - 1, i + 0.8)], 'lo': 0.45, 'hi': 0.75},
                         strength_=0.0, additive=True)
    ob = card(scr, f'smoke{i}', m, rng.uniform(-4, 4), rng.uniform(-2.5, 2.5), rng.uniform(3, 8), rng.uniform(5, 8))
    keys(g.inputs[1], [(0, 0.0), (F(0.15), 0.1), (OPEN, 0.18), (N - 1, 0.06)])
    ob.rotation_mode = 'XYZ'; r0 = ob.rotation_euler.copy()
    for f, d in [(0, 0), (N - 1, rng.choice([-1, 1]) * 0.5)]:
        ob.rotation_euler = (r0.x, r0.y, r0.z + d); ob.keyframe_insert('rotation_euler', frame=f)

# círculo de runas (acende de 8% a 30%, gira, estoura junto)
mc, mcm = magic_circle(scr, 'runes', 2.9, (1.0, 0.35, 0.08), 0.0, depth=0.4, ticks=72, glyphs=16)
keys(strength(mcm), [(0, 0.0), (F(0.08), 0.0), (F(0.3), 1.4), (F(0.55), 1.8), (OPEN, 3.5), (F(0.8), 0.0)])
q0 = mc.rotation_euler.to_quaternion(); mc.rotation_mode = 'QUATERNION'
from mathutils import Matrix
for f in range(0, N, 2):
    mc.rotation_quaternion = q0 @ Matrix.Rotation(0.9 * f / (N - 1), 4, 'Z').to_quaternion(); mc.keyframe_insert('rotation_quaternion', frame=f)
anim_scale(mc, [(0, 0.85), (F(0.3), 1.0), (OPEN, 1.04), (F(0.85), 3.4)])
mc2, mcm2 = magic_circle(scr, 'runes2', 1.9, (1.0, 0.6, 0.2), 0.0, depth=0.3, ticks=36, glyphs=8, seed=5)
keys(strength(mcm2), [(0, 0.0), (F(0.18), 0.0), (F(0.38), 1.6), (OPEN, 4.0), (F(0.78), 0.0)])
q1 = mc2.rotation_euler.to_quaternion(); mc2.rotation_mode = 'QUATERNION'
for f in range(0, N, 2):
    mc2.rotation_quaternion = q1 @ Matrix.Rotation(-1.6 * f / (N - 1), 4, 'Z').to_quaternion(); mc2.keyframe_insert('rotation_quaternion', frame=f)

# anel de fogo: duas camadas (miolo denso + línguas externas)
ring_root = bpy.data.objects.new('ring', None); link(ring_root); ring_root.location = scr(0, 0, 0); scr.face(ring_root)
fm, fg = polar_fire('fire', 1.15, 2.3, FIRE, [(0, 0), (N - 1, 3.2)], [(0, 0), (N - 1, 2.6)], k_ang=2.2, k_rad=2.2, strength_=1.9, edge=0.42, scale=1.3)
f1 = disc('fire', 0.9, 2.6, 160); f1.parent = ring_root; f1.data.materials.append(fm)
tm, tg = polar_fire('tongues', 1.6, 3.4, FIRE, [(0, 10), (N - 1, 13.5)], [(0, 0), (N - 1, 3.8)], k_ang=3.4, k_rad=1.6, strength_=1.5, edge=0.5, scale=1.8)
f2 = disc('tongues', 1.3, 3.6, 160); f2.parent = ring_root; f2.data.materials.append(tm); f2.location.z = -0.05
keys(fg.inputs[1], [(0, 0.0), (F(0.22), 0.0), (F(0.4), 1.0), (F(0.6), 1.15), (OPEN, 1.5), (F(0.9), 0.6)])
keys(tg.inputs[1], [(0, 0.0), (F(0.3), 0.0), (F(0.48), 0.9), (OPEN, 1.4), (F(0.9), 0.4)])
# nasce pequeno, respira, abre (ease-in forte = engole a tela)
anim_scale(ring_root, [(0, 0.25), (F(0.25), 0.35), (F(0.45), 1.0), (F(0.55), 0.96), (F(0.63), 1.02), (OPEN, 0.94), (F(0.8), 3.2), (N - 1, 7.5)])

# núcleo incandescente
glow(scr, 'core', (1.0, 0.45, 0.08), 1.5, -0.2, [(0, 0.1), (F(0.3), 0.6), (F(0.5), 1.0), (F(0.6), 0.8), (OPEN - 1, 1.6), (OPEN + 2, 3.0), (F(0.85), 0.5), (N - 1, 0.2)], 3.2)
glow(scr, 'corewhite', (1.0, 0.9, 0.7), 0.45, -0.3, [(0, 0.0), (F(0.35), 1.0), (F(0.6), 1.6), (OPEN + 1, 5.0), (F(0.82), 0.0)], 3.0)
glow(scr, 'heat', (0.8, 0.12, 0.02), 6.0, 1.0, [(0, 0.0), (F(0.4), 0.12), (OPEN, 0.25), (OPEN + 3, 0.5), (N - 1, 0.15)], 2.0)
glow(scr, 'flash', (1.0, 0.4, 0.1), 16.0, -3.0, [(0, 0.0), (OPEN - 1, 0.0), (OPEN + 2, 0.35), (F(0.92), 0.0)], 3.0)

# brasas em espiral (rastro alongado na direção do movimento)
em_mats = [emit_mat(f'ember{i}', c, k) for i, (c, k) in enumerate([((1.0, 0.45, 0.06), 6), ((1.0, 0.7, 0.2), 7), ((1.0, 0.25, 0.03), 5)])]
for i in range(110):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=rng.uniform(0.012, 0.03))
    ob = bpy.context.active_object; ob.data.materials.append(em_mats[i % 3])
    a0 = rng.uniform(0, 2 * math.pi); r0 = rng.uniform(4, 9); dep = rng.uniform(-0.5, 3)
    t_in = rng.uniform(0.0, 0.25); life = rng.uniform(0.35, 0.5)
    prev = None
    for f in range(0, OPEN + 1):
        t = (f / (N - 1) - t_in) / life
        if t < 0 or t > 1:
            sc = 0.0; p = scr(math.cos(a0) * r0, math.sin(a0) * r0, dep)
        else:
            k = t ** 1.6; r = r0 * (1 - k) + 0.3 * k; a = a0 + 3.2 * k
            p = scr(math.cos(a) * r, math.sin(a) * r * 0.92, dep * (1 - k)); sc = math.sin(math.pi * min(1, t * 1.1)) ** 0.5
        ob.location = p
        if prev is not None and sc > 0:
            d = p - prev
            if d.length > 1e-4:
                ob.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); ob.scale = (sc, sc, sc * min(5, 1 + d.length * 6))
            else:
                ob.scale = (sc,) * 3
        else:
            ob.scale = (sc,) * 3
        prev = p
        for pth in ('location', 'scale', 'rotation_euler'): ob.keyframe_insert(pth, frame=f)

# estouro: faíscas, ondas de choque
burst(scr, 70, [(1.0, 0.5, 0.08), (1.0, 0.8, 0.3), (1.0, 0.3, 0.05)], OPEN, N - 1, dist=(3, 10), size=(0.015, 0.038), strength_=7, seed=7, gravity=0.8, stretch=2.5)
shockwave(scr, (1.0, 0.6, 0.2), OPEN, F(0.95), s0=1.2, s1=11, strength_=6, minor=0.035)
shockwave(scr, (1.0, 0.25, 0.04), OPEN + 2, F(0.97), s0=1.0, s1=8, strength_=3, minor=0.08)

camera_move(cam, [(0, 0.0), (OPEN, 2.2), (N - 1, 3.0)], shake=(OPEN, OPEN + 12, 0.18))
still_or_anim(s, OUT)
