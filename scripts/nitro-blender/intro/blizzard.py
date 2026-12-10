"""
Nevasca (Natal, rara) — 2,2 s.
Noite azul, neve em três planos com rajadas em diagonal; um cristal de gelo
hexagonal cresce braço a braço no centro, trinca e (≈70 %) se estilhaça em
lascas, com clarão gélido e geada tomando as bordas.
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 66; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.7, 0.07, 6.5))
rng = random.Random(77)
cam = camera((0, -12, 0), (0, 0, 0), lens=36 if PORTRAIT else 42, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
GROW0, GROW1, CRACK, BOOM = F(0.14), F(0.55), F(0.62), F(0.7)

sky, sky_em = backdrop(scr, 16, [(0, (0.02, 0.06, 0.16)), (0.55, (0.006, 0.018, 0.06)), (1, (0.002, 0.005, 0.02))], size=44)
keys(sky_em.inputs['Strength'], [(0, 1.0), (BOOM - 1, 1.1), (BOOM + 1, 2.6), (N - 1, 1.6)])
glow(scr, 'halo', (0.3, 0.6, 1.0), 7, 6, [(0, 0.0), (GROW0, 0.05), (GROW1, 0.3), (CRACK, 0.45), (BOOM, 0.0)], 2.0)

# neve em três planos; rajadas aceleram em ondas
def gust(t):  # deslocamento acumulado
    return t * 1.0 + 0.35 * (1 - math.cos(t * 9)) + (2.5 * max(0, t - 0.66) ** 2 * 10 if t > 0.66 else 0)
for plane_i, (n, depth, rad, spd, stretch, strg) in enumerate([(160, 9, (0.02, 0.035), 5, 1.0, 1.2), (110, 4, (0.025, 0.04), 8, 2.2, 1.6), (45, -3, (0.018, 0.032), 13, 5.0, 1.2)]):
    m = add_mat(f'snow{plane_i}', (0.85, 0.92, 1.0), strg)
    for i in range(n):
        bpy.ops.mesh.primitive_circle_add(vertices=10, radius=1, fill_type='TRIFAN')
        ob = bpy.context.active_object; ob.data.materials.append(m); ob.rotation_euler = (math.pi / 2, 0, math.radians(0))
        r = rng.uniform(*rad); ob.scale = (r * stretch, r, r)
        x0, y0, ph = rng.uniform(-16, 16), rng.uniform(-10, 10), rng.uniform(0, 100)
        span = 30
        for f in range(0, N, 2):
            g = gust(f / (N - 1)) * spd
            x = (x0 + g * 1.0 + ph) % span - span / 2; y = (y0 - g * 0.55 + math.sin(f * 0.2 + ph) * 0.15) % 20 - 10
            ob.location = scr(x, y, depth); ob.keyframe_insert('location', frame=f)
            ob.rotation_euler = (math.pi / 2, math.radians(-29), 0)
        fc = ob.animation_data.action.fcurves
        for c in fc:
            for kp in c.keyframe_points: kp.interpolation = 'CONSTANT' if False else 'LINEAR'
        # evita o "salto" do wrap: esconde a partícula no quadro em que dá a volta
        prev = None
        for f in range(0, N, 2):
            g = gust(f / (N - 1)) * spd
            x = (x0 + g + ph) % span - span / 2
            jump = prev is not None and abs(x - prev) > span / 2
            ob.hide_render = jump; ob.keyframe_insert('hide_render', frame=f)
            if jump: ob.hide_render = False; ob.keyframe_insert('hide_render', frame=f + 2)
            prev = x

# o cristal
crys = empty('crys', (0, 0), 1.5)
ICE = add_mat('ice', (0.25, 0.62, 1.0), 0.0); ICE2 = add_mat('ice2', (0.55, 0.85, 1.0), 0.0); EDGE = add_mat('edge', (0.9, 0.97, 1.0), 0.0)
keys(strength(ICE), [(0, 0.0), (GROW0, 0.6), (GROW1, 0.8), (CRACK, 1.0), (BOOM, 1.6)])
keys(strength(ICE2), [(0, 0.0), (GROW0, 0.8), (GROW1, 1.0), (CRACK, 1.3), (BOOM, 2.0)])
keys(strength(EDGE), [(0, 0.0), (GROW0, 1.4), (GROW1, 1.8), (CRACK, 2.6), (BOOM, 4.0)])
shape('hexc', circle_pts(0, 0, 0.55, 6, math.pi / 6), ICE, 0, crys)
shape('hexi', circle_pts(0, 0, 0.3, 6, math.pi / 6), ICE2, -0.01, crys)
stroke('hexe', circle_pts(0, 0, 0.55, 6, math.pi / 6) + [circle_pts(0, 0, 0.55, 6, math.pi / 6)[0]], EDGE, 0.018, -0.02, crys)
L = 3.1
for k in range(6):
    arm = empty(f'arm{k}', (0, 0), 0, crys); arm.rotation_euler = (0, -k * math.pi / 3 - math.pi / 2, 0)
    a0 = GROW0 + k * 2
    shape(f'am{k}', [(0.3, 0), (0.6, 0.12), (L, 0.0), (0.6, -0.12)], ICE, 0, arm)
    shape(f'ami{k}', [(0.35, 0), (0.7, 0.05), (L - 0.3, 0.0), (0.7, -0.05)], ICE2, -0.01, arm)
    stroke(f'ame{k}', [(0.3, 0), (0.6, 0.12), (L, 0.0), (0.6, -0.12), (0.3, 0)], EDGE, 0.012, -0.02, arm)
    shape(f'tip{k}', circle_pts(L * 0.62, 0, 0.32, 6, math.pi / 6), ICE, -0.005, arm)
    stroke(f'tipe{k}', circle_pts(L * 0.62, 0, 0.32, 6, math.pi / 6) + [circle_pts(L * 0.62, 0, 0.32, 6, math.pi / 6)[0]], EDGE, 0.01, -0.02, arm)
    for f, v in [(0, 0.0), (a0, 0.0), (a0 + 12, 1.0)]:
        arm.scale = (v, v, v); arm.keyframe_insert('scale', frame=f)
    for j, (u, bl) in enumerate([(0.32, 0.9), (0.52, 1.05), (0.78, 0.6)]):
        for sg in (-1, 1):
            br = empty(f'br{k}{j}{sg}', (u * L, 0), 0, arm); br.rotation_euler = (0, -sg * math.pi / 3, 0)
            shape(f'bm{k}{j}{sg}', [(0, 0.06), (bl, 0), (0, -0.06)], ICE, 0, br)
            stroke(f'be{k}{j}{sg}', [(0, 0.06), (bl, 0), (0, -0.06)], EDGE, 0.009, -0.02, br)
            for sb in (0.4, 0.7):
                shape(f'bs{k}{j}{sg}{sb}', [(sb * bl, 0.0), (sb * bl + 0.22 * bl, 0.2 * bl), (sb * bl + 0.08, 0.0)], ICE2, -0.01, br)
            b0 = a0 + 6 + j * 4
            for f, v in [(0, 0.0), (b0, 0.0), (b0 + 10, 1.0)]:
                br.scale = (v, v, v); br.keyframe_insert('scale', frame=f)
for f, sc, rz in [(0, 0.8, 0.0), (GROW1, 1.0, 0.35), (CRACK, 1.04, 0.42), (BOOM - 1, 1.1, 0.46)]:
    crys.scale = (sc, sc, sc); crys.rotation_euler = (0, -rz, 0)
    crys.keyframe_insert('scale', frame=f); crys.keyframe_insert('rotation_euler', frame=f)
# trincas
CR = add_mat('crack', (1, 1, 1), 0.0)
keys(strength(CR), [(0, 0.0), (CRACK - 1, 0.0), (CRACK, 6.0), (BOOM, 8.0)])
for k in range(7):
    a = rng.uniform(0, math.tau); pts = [(0, 0)]; p = [0.0, 0.0]
    for j in range(6):
        a += rng.uniform(-0.5, 0.5); st = rng.uniform(0.25, 0.5)
        p = [p[0] + math.cos(a) * st, p[1] + math.sin(a) * st]; pts.append(tuple(p))
    c = stroke(f'cr{k}', pts, CR, 0.012, -0.04, crys)
    for f, v in [(0, 0.0), (CRACK - 1 + k // 3, 0.0), (CRACK + 2 + k // 3, 1.0)]:
        c.scale = (v, v, v); c.keyframe_insert('scale', frame=f)
crys.hide_render = False; crys.keyframe_insert('hide_render', frame=BOOM)
for ch in crys.children_recursive:
    ch.hide_render = False; ch.keyframe_insert('hide_render', frame=BOOM); ch.hide_render = True; ch.keyframe_insert('hide_render', frame=BOOM + 1)
# tremor antes de quebrar
for f in range(CRACK, BOOM):
    crys.location = (rng.uniform(-0.05, 0.05), 1.5, rng.uniform(-0.05, 0.05)); crys.keyframe_insert('location', frame=f)

# lascas
SH = [add_mat(f'sh{i}', c, 0.0) for i, c in enumerate([(0.3, 0.65, 1.0), (0.6, 0.88, 1.0), (0.9, 0.97, 1.0)])]
for i, m in enumerate(SH):
    keys(strength(m), [(0, 0.0), (BOOM - 1, 0.0), (BOOM, [2.5, 3.0, 5.0][i]), (BOOM + 10, [1.5, 1.8, 2.5][i]), (N - 1, 0.6)])
for i in range(90):
    a = rng.uniform(0, math.tau); r0 = rng.uniform(0, 3.0)
    x0, y0 = math.cos(a) * r0, math.sin(a) * r0
    sz = rng.uniform(0.12, 0.38) * (1.2 - r0 / 4)
    pts = [(rng.uniform(-1, 1) * sz, rng.uniform(-1, 1) * sz) for _ in range(3)]
    sh = shape(f'shd{i}', pts, SH[i % 3], 0, None, loc=(x0, y0))
    d = rng.uniform(4, 11); spin = rng.uniform(-8, 8)
    dz = rng.uniform(-6, 1)
    for f, pos, sc, rot in [(0, (x0, 1.5, y0), 0, (0, 0, 0)), (BOOM - 1, (x0, 1.5, y0), 0, (0, 0, 0)), (BOOM, (x0, 1.5, y0), 1, (0, 0, 0)),
                            (N - 1, (x0 + math.cos(a) * d, 1.5 + dz, y0 + math.sin(a) * d - 1.5), 0.7, (spin * 0.3, spin, spin * 0.5))]:
        sh.location = pos; sh.scale = (sc, sc, sc); sh.rotation_euler = (math.pi / 2 + rot[0], rot[1], rot[2])
        sh.keyframe_insert('location', frame=f); sh.keyframe_insert('scale', frame=f); sh.keyframe_insert('rotation_euler', frame=f)
    for fc in sh.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            if kp.co[0] == BOOM: kp.interpolation = 'QUAD'; kp.easing = 'EASE_OUT'

glow(scr, 'flash', (0.55, 0.8, 1.0), 16, 2, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 0.55), (BOOM + 4, 0.18), (N - 1, 0.07)], 1.8)
glow(scr, 'core', (0.9, 0.97, 1.0), 4, 1.4, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 1.3), (BOOM + 6, 0.0)], 2.4)
shockwave(scr, (0.6, 0.85, 1.0), BOOM, BOOM + 12, 0.5, 11, 3.5, 0.035, 1.4)
shockwave(scr, (1.0, 1.0, 1.0), BOOM + 1, BOOM + 14, 0.3, 8, 1.2, 0.015, 1.3)
# geada nas bordas
for k, (cx, cy) in enumerate([(-1, -1), (1, -1), (1, 1), (-1, 1)]):
    fm, fg = billboard_mat(f'frost{k}', (0.6, 0.82, 1.0), noise=dict(scale=5, detail=12, lo=0.48, hi=0.7, offset=(k * 3.0, k, 0)), strength_=0.0)
    card(scr, f'frost{k}', fm, cx * 2.5, cy * 1.5, -6.5, 1.9)
    keys(fg.inputs[1], [(0, 0.0), (GROW1, 0.15), (BOOM, 0.9), (N - 1, 1.2)])

camera_move(cam, [(0, 0.0), (GROW1, 1.5), (BOOM, 2.0), (N - 1, 2.6)], shake=(BOOM, BOOM + 10, 0.14))
still_or_anim(s, OUT)
