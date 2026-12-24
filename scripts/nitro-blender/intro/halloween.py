"""
Noite das Bruxas (Datas, épica) — 2,4 s.
Lua cheia enorme sobre a colina com árvores secas e lápides; névoa rasteira
desliza, uma revoada de morcegos sai da lua em direção à câmera e (≈70 %) a
abóbora acende olhos e boca num clarão laranja com brasas.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 72; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.75, 0.07, 6.5))
rng = random.Random(31)
cam = camera((0, -12, 0.2), (0, 0, 0.2), lens=34 if PORTRAIT else 40, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.2))
BATS0, BATS1, GLOW0, BOOM = F(0.18), F(0.64), F(0.5), F(0.7)

sky, sky_em = backdrop(scr, 16, [(0, (0.22, 0.07, 0.2)), (0.5, (0.06, 0.02, 0.09)), (1, (0.01, 0.005, 0.025))], size=46, center=(0, 2))
keys(sky_em.inputs['Strength'], [(0, 1.0), (BOOM - 1, 0.9), (BOOM + 1, 1.25), (N - 1, 1.1)])
starfield(scr, 90, depth=(12, 15), spread=13, size=(0.006, 0.016), strength_=1.6, seed=5)
# lua cheia com crateras
moon = empty('moon', (2.6, 2.2), 13)
shape('moond', circle_pts(0, 0, 2.3, 96), emit_mat('moonm', (1.0, 0.82, 0.45), 1.6), 0, moon)
for i in range(9):
    a = rng.uniform(0, math.tau); r = rng.uniform(0, 1.7)
    shape(f'crat{i}', circle_pts(math.cos(a) * r, math.sin(a) * r, rng.uniform(0.15, 0.45), 32), emit_mat(f'cr{i}', (0.85, 0.62, 0.3), 1.6), -0.01, moon)
glow(scr, 'moong', (1.0, 0.7, 0.35), 8, 13.1, [(0, 0.35), (N - 1, 0.4)], 2.0, x=2.6, y=2.2)
for f, sc in [(0, 0.92), (N - 1, 1.0)]:
    moon.scale = (sc, sc, sc); moon.keyframe_insert('scale', frame=f)
# colina, árvores secas, lápides, portão
SIL = emit_mat('sil', (0.004, 0.002, 0.008)); SIL2 = emit_mat('sil2', (0.02, 0.008, 0.03))
pts = [(-16, -12)] + [(-16 + i * 0.5, -1.7 + 0.9 * math.exp(-((-16 + i * 0.5 + 3) / 4.5) ** 2) + 0.15 * math.sin(i)) for i in range(65)] + [(16, -12)]
shape('hill2', pts, SIL2, 9)
pts = [(-16, -12)] + [(-16 + i * 0.5, -2.6 + 0.7 * math.exp(-((-16 + i * 0.5 - 3.5) / 3.5) ** 2) + 0.08 * math.sin(i * 1.7)) for i in range(65)] + [(16, -12)]
shape('hill', pts, SIL, 5)
def tree(name, x, z, depth, sc, seed):
    r = random.Random(seed)
    def branch(p, a, L, w, d):
        if d == 0 or L < 0.08: return
        q = (p[0] + math.cos(a) * L, p[1] + math.sin(a) * L)
        shape(f'{name}{p[0]:.2f}{p[1]:.2f}{d}', [(p[0] - math.sin(a) * w, p[1] + math.cos(a) * w), (q[0] - math.sin(a) * w * 0.6, q[1] + math.cos(a) * w * 0.6),
                                                  (q[0] + math.sin(a) * w * 0.6, q[1] - math.cos(a) * w * 0.6), (p[0] + math.sin(a) * w, p[1] - math.cos(a) * w)], SIL, depth)
        for k in range(2 + (r.random() < 0.4)):
            branch(q, a + r.uniform(-0.75, 0.75), L * r.uniform(0.55, 0.78), w * 0.62, d - 1)
    branch((x, z), math.pi / 2 + r.uniform(-0.15, 0.15), 1.3 * sc, 0.12 * sc, 6)
tree('trA', -5.6, -1.9, 4.9, 1.2, 1); tree('trB', 6.2, -2.3, 4.9, 0.95, 2); tree('trC', -1.6, -1.1, 8.9, 0.6, 3)
for k, (x, h) in enumerate([(-3.4, 0.55), (-2.6, 0.45), (4.0, 0.5), (5.0, 0.4), (1.9, 0.42)]):
    zb = -2.6 + 0.7 * math.exp(-((x - 3.5) / 3.5) ** 2) - 0.05
    shape(f'grave{k}', [(x - 0.2, zb), (x + 0.2, zb), (x + 0.2, zb + h)] + [(x + math.cos(a) * 0.2, zb + h + math.sin(a) * 0.2) for a in [i / 10 * math.pi for i in range(11)]] + [(x - 0.2, zb + h)], SIL, 4.9)
# névoa rasteira
def mist_mat(name, seed, kk):
    m, g = billboard_mat(name, (0.55, 0.45, 0.75), noise=dict(scale=2.2, detail=8, lo=0.45, hi=0.75, w=[(0, seed), (N - 1, seed + 0.6)], offset=(seed, 0, 0)), strength_=0.0)
    keys(g.inputs[1], kk); return m
for i in range(8):
    d = 6.5 - i * 0.9; x = rng.uniform(-6, 6); z = -2.6 + rng.uniform(-0.5, 0.6)
    m = mist_mat(f'mist{i}', i * 1.7, [(0, 0.22), (BOOM, 0.22), (BOOM + 3, 0.3), (N - 1, 0.25)])
    c = card(scr, f'mist{i}', m, x, z - 0.2, d, 5.5, 1.6)
    dx = rng.choice([-1, 1]) * rng.uniform(1.0, 2.0)
    anim_loc(c, [(0, scr(x, z - 0.2, d)), (N - 1, scr(x + dx, z - 0.2, d))])

# abóbora
pk = empty('pumpkin', (0, -2.05), 2.5)
bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1.0); b = bpy.context.active_object; b.parent = pk
for v in b.data.vertices:
    phi = math.atan2(v.co.y, v.co.x); rib = 1 + 0.07 * math.cos(phi * 8)
    v.co.x *= 1.3 * rib; v.co.y *= 1.3 * rib; v.co.z *= 0.95
b.data.materials.append(toon_mat('pk', (0.75, 0.22, 0.02), 0.45, rim=(1.0, 0.6, 0.2)))
for p in b.data.polygons: p.use_smooth = True
outline(b, 0.03, (0.05, 0.01, 0.0))
bpy.ops.mesh.primitive_cylinder_add(radius=0.13, depth=0.5, vertices=8); st = bpy.context.active_object; st.parent = pk
st.location = (0.05, 0, 1.05); st.rotation_euler = (0, 0.3, 0); st.data.materials.append(toon_mat('stem', (0.15, 0.25, 0.05), 0.5))
FACE = add_mat('face', (1.0, 0.55, 0.05), 0.0)
keys(strength(FACE), [(0, 0.0), (GLOW0, 0.0), (GLOW0 + 3, 0.8), (GLOW0 + 5, 0.2), (BOOM - 3, 1.5), (BOOM - 2, 0.4), (BOOM, 9.0), (BOOM + 8, 4.0), (N - 1, 3.0)])
INNER = add_mat('inner', (1.0, 0.85, 0.3), 0.0)
keys(strength(INNER), [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 8.0), (BOOM + 8, 3.0), (N - 1, 2.0)])
face = empty('face', (0, 0), -1.32, pk)
for sx in (-1, 1):
    e = [(sx * 0.25, 0.15), (sx * 0.75, 0.12), (sx * 0.52, 0.6)]
    shape(f'eye{sx}', e, FACE, 0, face); shape(f'eyei{sx}', [(sx * 0.35, 0.2), (sx * 0.65, 0.18), (sx * 0.52, 0.45)], INNER, -0.01, face)
shape('nose', [(-0.1, -0.08), (0.1, -0.08), (0, 0.1)], FACE, 0, face)
mouth = [(-0.85, -0.25), (-0.6, -0.38), (-0.45, -0.25), (-0.3, -0.4), (-0.1, -0.28), (0.1, -0.42), (0.3, -0.28), (0.45, -0.4), (0.6, -0.26), (0.85, -0.25),
         (0.6, -0.62), (0.3, -0.72), (0.2, -0.58), (0.05, -0.75), (-0.1, -0.6), (-0.3, -0.74), (-0.6, -0.62)]
shape('mouth', mouth, FACE, 0, face)
glow(scr, 'pkglow', (1.0, 0.5, 0.05), 3.5, 1.1, [(0, 0.0), (GLOW0, 0.0), (GLOW0 + 3, 0.15), (BOOM, 0.55), (BOOM + 8, 0.3), (N - 1, 0.22)], 2.2, y=-2.15)
for f, sc in [(0, 0.95), (BOOM - 1, 0.95), (BOOM, 1.12), (BOOM + 3, 0.97), (BOOM + 6, 1.0)]:
    pk.scale = (sc, sc, sc); pk.keyframe_insert('scale', frame=f)

# morcegos: saem da lua e voam para a câmera
BAT = emit_mat('bat', (0.004, 0.002, 0.006))
def bat(name):
    root = empty(name, (0, 0), 0)
    shape(name + 'b', circle_pts(0, 0, 0.09, 12), BAT, 0, root)
    shape(name + 'h', [(-0.06, 0.06), (-0.08, 0.16), (-0.02, 0.1), (0.02, 0.1), (0.08, 0.16), (0.06, 0.06)], BAT, 0, root)
    wings = []
    for sg in (-1, 1):
        w = empty(f'{name}w{sg}', (0, 0), 0, root)
        shape(f'{name}wp{sg}', [(0, 0.04), (sg * 0.2, 0.14), (sg * 0.45, 0.1), (sg * 0.55, -0.05), (sg * 0.42, -0.02), (sg * 0.35, -0.1), (sg * 0.22, -0.03), (sg * 0.12, -0.08), (0, -0.04)], BAT, 0, w)
        wings.append(w)
    return root, wings
for i in range(34):
    rt, wings = bat(f'bat{i}')
    t0 = rng.randint(BATS0, BATS1 - 8); t1 = t0 + rng.randint(14, 24)
    sx, sz = 2.6 + rng.uniform(-0.8, 0.8), 2.2 + rng.uniform(-0.8, 0.8)
    ex, ez = rng.uniform(-9, 9), rng.uniform(-3, 6); ed = rng.uniform(-6, -2)
    ph = rng.uniform(0, 6); sc0 = rng.uniform(0.6, 1.0)
    for f in range(0, N, 1):
        if f < t0: u = 0
        elif f > t1: u = 1
        else: u = (f - t0) / (t1 - t0)
        uu = u * u
        rt.location = (sx + (ex - sx) * uu + 0.4 * math.sin(f * 0.4 + ph) * u, 12 + (ed - 12) * uu, sz + (ez - sz) * u + 0.3 * math.sin(f * 0.6 + ph))
        sc = 0.0 if f < t0 or f > t1 else sc0
        rt.scale = (sc, sc, sc); rt.keyframe_insert('location', frame=f); rt.keyframe_insert('scale', frame=f)
        fl = math.sin(f * 1.6 + ph)
        for w in wings:
            w.scale = (1, 1, 0.3 + 0.7 * abs(fl)); w.rotation_euler = (0, 0.4 * fl * (1 if w.name.endswith('-1') else -1), 0)
            w.keyframe_insert('scale', frame=f); w.keyframe_insert('rotation_euler', frame=f)
    rt.rotation_euler = (0, rng.uniform(-0.3, 0.3), 0)

# estouro laranja
glow(scr, 'flash', (1.0, 0.55, 0.15), 16, 0, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 0.22), (BOOM + 4, 0.08), (N - 1, 0.03)], 1.7, y=-1.5)
shockwave(scr, (1.0, 0.55, 0.1), BOOM + 2, BOOM + 14, 0.45, 12, 2.6, 0.03, 1.2, y=-1.9)
shockwave(scr, (0.7, 0.35, 1.0), BOOM + 4, BOOM + 17, 0.3, 9, 1.6, 0.02, 1.3, y=-1.9)
burst(scr, 70, [(1.0, 0.6, 0.1), (1.0, 0.85, 0.3), (0.75, 0.4, 1.0)], BOOM, N - 1, dist=(3, 10), size=(0.02, 0.045), strength_=6.0, seed=6, origin=scr(0, -1.9, 1.0), stretch=2.5, gravity=-1.0)
camera_move(cam, [(0, 0.0), (BATS1, 1.6), (BOOM, 2.4), (N - 1, 2.8)], shake=(BOOM, BOOM + 9, 0.1))
still_or_anim(s, OUT)
