"""
Eclipse (Celestial, épica) — 2,3 s.
O sol arde num céu azul; a lua desliza e o cobre, o céu escurece e as estrelas
surgem; na totalidade a coroa perolada acende com protuberâncias rubras e
(≈70 %) o anel de diamante explode num clarão em cruz que revela o perfil.
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 69; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.8, 0.06, 6.5))
rng = random.Random(23)
cam = camera((0, -12, 0), (0, 0, 0), lens=40 if PORTRAIT else 44, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
TOTAL, DIAMOND, BOOM = F(0.5), F(0.64), F(0.7)
R = 1.05; D = 8

sky, sky_em = backdrop(scr, 16, [(0, (0.25, 0.45, 0.85)), (0.5, (0.08, 0.18, 0.45)), (1, (0.02, 0.05, 0.16))], size=46)
keys(sky_em.inputs['Strength'], [(0, 0.9), (F(0.3), 0.45), (TOTAL, 0.06), (DIAMOND, 0.06), (BOOM, 0.4), (N - 1, 0.5)])
starfield(scr, 200, depth=(10, 15), spread=14, size=(0.006, 0.018), strength_=1.4, seed=11)
for o in bpy.data.objects:
    if o.name.startswith('star') and o.active_material:
        for n in o.active_material.node_tree.nodes:
            if n.type == 'EMISSION':
                if not n.inputs['Strength'].is_linked and not (n.id_data.animation_data and n.id_data.animation_data.action):
                    keys(n.inputs['Strength'], [(0, 0.0), (F(0.3), 0.0), (TOTAL, 2.2), (BOOM, 2.2), (N - 1, 1.2)])

# sol
sun = shape('sun', circle_pts(0, 0, R, 96), emit_mat('sun', (1.0, 0.93, 0.75), 6.0), D)
glow(scr, 'sunhalo', (1.0, 0.85, 0.55), 6, D + 0.1, [(0, 1.0), (F(0.3), 0.6), (TOTAL - 4, 0.12), (TOTAL, 0.0), (DIAMOND - 1, 0.0), (BOOM, 0.0)], 2.0)
glow(scr, 'sunhalo2', (1.0, 0.95, 0.85), 2.6, D + 0.05, [(0, 1.2), (F(0.3), 0.9), (TOTAL - 3, 0.3), (TOTAL, 0.0)], 2.4)
# coroa perolada (fluxo polar)
CORONA = [(0.0, (0.0, 0.0, 0.0, 0.0)), (0.25, (0.2, 0.28, 0.7, 0.6)), (0.55, (0.6, 0.7, 1.0, 1.0)), (0.85, (0.92, 0.95, 1.0, 1.0)), (1.0, (1.0, 1.0, 1.0, 1.0))]
cm, cg = polar_fire('corona', R * 0.98, R * 3.4, CORONA, [(0, 0), (N - 1, 2.0)], [(0, 0), (N - 1, 1.2)], k_ang=4.5, k_rad=1.2, strength_=1.3, edge=0.45, scale=1.6)
cd = disc('corona', R * 0.98, R * 3.6, 192); cd.rotation_euler = (math.pi / 2, 0, 0); cd.location = (0, D + 0.02, 0); cd.data.materials.append(cm)
keys(cg.inputs[1], [(0, 0.0), (TOTAL - 4, 0.0), (TOTAL + 2, 1.0), (DIAMOND, 1.15), (BOOM, 1.3), (BOOM + 6, 0.7), (N - 1, 0.5)])
cr2, cg2 = polar_fire('corona2', R, R * 2.0, CORONA, [(0, 5), (N - 1, 7.5)], [(0, 0), (N - 1, 0.8)], k_ang=9, k_rad=2.5, strength_=1.6, edge=0.4, scale=1.2)
c2 = disc('corona2', R, R * 2.2, 192); c2.rotation_euler = (math.pi / 2, 0, 0); c2.location = (0, D + 0.015, 0); c2.data.materials.append(cr2)
keys(cg2.inputs[1], [(0, 0.0), (TOTAL - 3, 0.0), (TOTAL + 2, 1.1), (BOOM, 1.3), (BOOM + 6, 0.6), (N - 1, 0.4)])
for ob in (cd, c2):
    for f, r_ in [(0, 0.0), (N - 1, 0.25)]:
        ob.rotation_euler = (math.pi / 2, r_, 0); ob.keyframe_insert('rotation_euler', frame=f)
# protuberâncias rubras na borda
PR = add_mat('prom', (1.0, 0.18, 0.3), 0.0)
keys(strength(PR), [(0, 0.0), (TOTAL - 2, 0.0), (TOTAL + 3, 3.0), (BOOM, 4.0), (BOOM + 4, 0.0)])
for k, a in enumerate([0.5, 2.2, 3.6, 5.2]):
    pts = []
    for i in range(17):
        u = i / 16; ang = a + (u - 0.5) * 0.22; rr = R * (1.0 + 0.16 * math.sin(math.pi * u) * (1 + 0.3 * math.sin(u * 9 + k)))
        pts.append((math.cos(ang) * rr, math.sin(ang) * rr))
    pts += [(math.cos(a + 0.11) * R * 0.97, math.sin(a + 0.11) * R * 0.97), (math.cos(a - 0.11) * R * 0.97, math.sin(a - 0.11) * R * 0.97)]
    shape(f'prom{k}', pts, PR, D - 0.05)
# lua
moon = shape('moon', circle_pts(0, 0, R * 1.015, 96), emit_mat('moon', (0.004, 0.005, 0.012), 1.0), D - 0.1)
def mx(f, x):
    moon.location = (x, D - 0.1, 0.04 * x); moon.keyframe_insert('location', frame=f)
mx(0, -3.4); mx(TOTAL, 0.0); mx(DIAMOND, 0.06); mx(BOOM, 0.13); mx(N - 1, 0.5)
for fc in moon.animation_data.action.fcurves:
    for kp in fc.keyframe_points:
        if kp.co[0] == 0: kp.interpolation = 'QUAD'; kp.easing = 'EASE_OUT'

# anel de diamante: ponto na borda esquerda que estoura em cruz
DX = -R * 0.99
dm = add_mat('dmd', (1.0, 0.97, 0.9), 0.0)
dot = shape('dmdot', circle_pts(0, 0, 0.11, 24), dm, D - 0.2, None, loc=(DX, 0.04))
keys(strength(dm), [(0, 0.0), (DIAMOND - 1, 0.0), (DIAMOND + 1, 6.0), (BOOM, 8.0), (BOOM + 6, 2.5), (N - 1, 1.0)])
glow(scr, 'dmglow', (1.0, 0.95, 0.85), 2.2, D + 0.03, [(0, 0.0), (DIAMOND - 1, 0.0), (DIAMOND + 1, 0.8), (BOOM, 1.2), (BOOM + 8, 0.35), (N - 1, 0.2)], 2.8, x=DX, y=0.04)
for k, (ang, L, wd) in enumerate([(0, 9, 0.05), (math.pi / 2, 6, 0.04), (math.pi / 4, 2.6, 0.025), (-math.pi / 4, 2.6, 0.025)]):
    pts = [(math.cos(ang) * L, math.sin(ang) * L), (-math.sin(ang) * wd, math.cos(ang) * wd), (-math.cos(ang) * L, -math.sin(ang) * L), (math.sin(ang) * wd, -math.cos(ang) * wd)]
    m = add_mat(f'flare{k}', (1.0, 0.92, 0.8) if k < 2 else (0.8, 0.85, 1.0), 0.0)
    fl = shape(f'flare{k}', pts, m, D - 0.3, None, loc=(DX, 0.04))
    keys(strength(m), [(0, 0.0), (DIAMOND, 0.0), (DIAMOND + 2, 1.5), (BOOM, 2.5), (BOOM + 8, 0.6), (N - 1, 0.3)])
    for f, sc in [(0, 0.0), (DIAMOND, 0.0), (DIAMOND + 3, 0.5), (BOOM + 2, 1.15), (N - 1, 1.3)]:
        fl.scale = (sc, 1, sc); fl.keyframe_insert('scale', frame=f)
glow(scr, 'flash', (1.0, 0.92, 0.8), 16, 2, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 0.35), (BOOM + 4, 0.12), (N - 1, 0.06)], 1.8, x=DX * 0.5)
shockwave(scr, (1.0, 0.9, 0.7), BOOM, BOOM + 14, 0.8, 12, 1.6, 0.018, 7.5, x=DX)
shockwave(scr, (0.6, 0.75, 1.0), BOOM + 2, BOOM + 16, 0.6, 9, 1.0, 0.012, 7.6, x=DX)
burst(scr, 40, [(1.0, 0.95, 0.8), (0.7, 0.8, 1.0)], BOOM, N - 1, dist=(3, 9), size=(0.012, 0.028), strength_=5.0, seed=5, origin=scr(DX, 0.04, 7.0), stretch=2.5)

camera_move(cam, [(0, 0.0), (TOTAL, 2.2), (BOOM, 2.8), (N - 1, 3.4)], shake=(BOOM, BOOM + 7, 0.06))
still_or_anim(s, OUT)
