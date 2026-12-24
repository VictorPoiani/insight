"""
Tsunami (Japão, épica) — 2,4 s, xilogravura.
Papel creme, Fuji e sol vermelho ao fundo, barcos no mar; a grande onda entra
pela direita, cresce, a crista com garras de espuma se curva e desaba sobre a
tela numa parede de espuma (≈70 %).
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import *

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 72; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(5.0, 0.0, 1.0))
rng = random.Random(8)
cam = ortho_cam(PORTRAIT)
CRASH = F(0.66); BOOM = F(0.7)

PAPER = (0.80, 0.68, 0.47); PAPER_D = (0.62, 0.48, 0.30)
INDIGO = (0.012, 0.035, 0.11); MID = (0.06, 0.2, 0.42); LIGHT = (0.32, 0.52, 0.66)
FOAM = (0.92, 0.88, 0.78); INK = (0.006, 0.008, 0.02); RED = (0.62, 0.06, 0.035)
M = {k: emit_mat(k, c, 1.0) for k, c in dict(paper=PAPER, indigo=INDIGO, mid=MID, light=LIGHT, foam=FOAM, ink=INK, red=RED,
                                               slate=(0.16, 0.2, 0.3), sea=(0.03, 0.09, 0.22), boat=(0.7, 0.55, 0.32)).items()}

# céu de papel com bokashi (faixa escura no topo)
def grad_mat(name, c0, c1, z0, z1):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
    tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sx.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = z0; mr.inputs['From Max'].default_value = z1
    nt.links.new(sx.outputs['Y'], mr.inputs['Value'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*c0, 1); mx.inputs[7].default_value = (*c1, 1)
    nt.links.new(mr.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[2], em.inputs['Color']); nt.links.new(em.outputs[0], o.inputs[0])
    return m
shape('sky', [(-30, -30), (30, -30), (30, 30), (-30, 30)], grad_mat('skyg', PAPER, PAPER_D, 2.0, 6.0), depth=30)

sun = shape('sun', circle_pts(0, 0, 1.15, 64), M['red'], depth=28, loc=(4.6, 2.6))
anim_loc(sun, [(0, (4.6, 28, 2.2)), (N - 1, (4.6, 28, 3.0))])

# Fuji
fuji = empty('fuji', (-2.2, -2.0), 26)
shape('fujib', [(-3.2, 0), (-0.55, 2.3), (0.55, 2.3), (3.2, 0)], M['slate'], 0, fuji)
shape('fujis', [(-0.95, 1.55), (-0.55, 2.3), (0.55, 2.3), (0.95, 1.55), (0.62, 1.7), (0.4, 1.45), (0.12, 1.75), (-0.2, 1.42), (-0.55, 1.72)], M['foam'], -0.01, fuji)
stroke('fujil', [(-3.2, 0), (-0.55, 2.3), (0.55, 2.3), (3.2, 0)], M['ink'], 0.025, -0.02, fuji)

# mar distante com listras
shape('sea', [(-30, -30), (30, -30), (30, -2.0), (-30, -2.0)], M['sea'], depth=24)
for i in range(7):
    z = -2.3 - i * 0.45
    pts = [(x * 0.5, z + 0.07 * math.sin(x * 0.9 + i)) for x in range(-40, 41)]
    l = stroke(f'sl{i}', pts, M['mid'], 0.03, 23.5)
    anim_loc(l, [(0, (0, 0, 0)), (N - 1, (-1.2 - i * 0.2, 0, 0))])

def make_wave(name, root, depth, claws=True, detail=1.0, bodym='indigo'):
    c = (-1.5, 1.5); T = 4.0
    def spiral(r0, k, th0, a=0.0, b=1.0, n=60, inset=0.0):
        outer, inner = [], []
        for i in range(n + 1):
            u = a + (b - a) * i / n; th = u * T; ph = math.pi / 2 + th
            ro = r0 - k * th - inset; ri = ro - (th0 * (1 - th / T) ** 0.8 + 0.05)
            outer.append((c[0] + math.cos(ph) * ro, c[1] + math.sin(ph) * ro))
            inner.append((c[0] + math.cos(ph) * ri, c[1] + math.sin(ph) * ri))
        return outer, inner
    body = [(13, -14), (13, -2.6), (9, -1.4), (7, -0.4), (5.5, 0.3), (3.8, 1.6), (2.0, 3.0), (0.2, 3.9), (-1.5, 4.1), (-1.55, 2.8),
            (-0.85, 2.2), (-0.45, 1.3), (-0.4, 0.8), (-1.2, -0.3), (-2.6, -1.0), (-3.6, -1.9), (-5, -2.5), (-7, -2.8), (-10, -3.4), (-14, -3.7), (-14, -14)]
    shape(f'{name}b', body, M[bodym], depth, root)
    o, i_ = spiral(2.6, 0.32, 1.25)
    shape(f'{name}s', o + i_[::-1], M['indigo'], depth - 0.01, root)
    # lábio em azul médio e claro (duas tintas)
    o2, i2 = spiral(2.6, 0.32, 0.8, 0.0, 0.92, inset=0.18)
    shape(f'{name}m', o2 + i2[::-1], M['mid'], depth - 0.02, root)
    o3, i3 = spiral(2.6, 0.32, 0.32, 0.0, 0.85, inset=0.22)
    shape(f'{name}l', o3 + i3[::-1], M['light'], depth - 0.03, root)
    # listras no dorso
    for k in range(int(6 * detail)):
        off = 0.35 + k * 0.42
        pts = [(x - off * 0.55, z - off) for x, z in [(6.8, -0.4), (5.4, 0.3), (3.7, 1.6), (1.9, 3.0), (0.2, 3.9), (-1.2, 4.05)]]
        pts = [p for p in pts if p[1] > -4.3 and p[0] > -0.3]
        if len(pts) > 2: stroke(f'{name}st{k}', pts, M['light'] if k % 2 else M['mid'], 0.035, depth - 0.02, root, smooth=True)
    # contorno de nanquim
    stroke(f'{name}ol', o, M['ink'], 0.04, depth - 0.05, root, smooth=True)
    stroke(f'{name}ob', body[3:9], M['ink'], 0.04, depth - 0.05, root, smooth=True)
    stroke(f'{name}of', body[9:18], M['ink'], 0.035, depth - 0.05, root, smooth=True)
    if not claws: return
    # espuma: faixa branca na borda e garras
    fo, fi = spiral(2.6, 0.32, 0.22, 0.04, 0.9, inset=-0.02)
    shape(f'{name}fb', fo + fi[::-1], M['foam'], depth - 0.04, root)
    r = random.Random(len(name))
    for j in range(int(13 * detail)):
        th = 0.25 + j * (3.4 / (13 * detail)); ph = math.pi / 2 + th; ro = 2.6 - 0.32 * th
        n = (math.cos(ph), math.sin(ph)); t = (-math.sin(ph), math.cos(ph))
        P = (c[0] + n[0] * ro, c[1] + n[1] * ro); L = 0.62 * (1 - th / T * 0.55)
        for f in range(3):
            sp = (f - 1) * 0.45; w = 0.09
            bx, bz = P[0] + t[0] * sp * L * 0.6, P[1] + t[1] * sp * L * 0.6
            tip = (bx + n[0] * L * 0.75 + t[0] * L * (0.75 + sp * 0.3), bz + n[1] * L * 0.75 + t[1] * L * (0.75 + sp * 0.3))
            mid = (bx + n[0] * L * 0.55 + t[0] * L * 0.2, bz + n[1] * L * 0.55 + t[1] * L * 0.2)
            pts = [(bx - t[0] * w, bz - t[1] * w), (mid[0] - t[0] * w * 0.6 - n[0] * 0.02, mid[1] - t[1] * w * 0.6), tip,
                   (mid[0] + t[0] * w * 0.4, mid[1] + t[1] * w * 0.4), (bx + t[0] * w, bz + t[1] * w)]
            shape(f'{name}c{j}{f}', pts, M['foam'], depth - 0.06, root)
            stroke(f'{name}cl{j}{f}', pts + [pts[0]], M['ink'], 0.009, depth - 0.07, root)
            tipd = shape(f'{name}cd{j}{f}', circle_pts(0, 0, 0.045 * (1 + r.random()), 10), M['foam'], depth - 0.06, root,
                         loc=(tip[0] + n[0] * 0.12, tip[1] + n[1] * 0.12))

# ondinhas ao fundo (mesma forma, pequenas)
for k, (x, z, sc, d) in enumerate([(-5.5, -3.0, 0.22, 20), (1.5, -3.4, 0.27, 19), (7.5, -2.9, 0.2, 21)]):
    rt = empty(f'sw{k}', (x, z), d); rt.scale = (sc, sc, sc)
    make_wave(f'sw{k}', rt, 0, claws=True, detail=0.5, bodym='sea')
    anim_loc(rt, [(0, (x, d, z)), (N - 1, (x - 2.5, d, z + 0.15))])

# barcos (oshiokuri) balançando
for k, (x, z, d, ph) in enumerate([(-3.8, -3.3, 18, 0.0), (2.8, -3.9, 17, 1.7)]):
    b = empty(f'boat{k}', (x, z), d)
    hull = [(-1.6, 0.1), (-1.2, -0.12), (1.2, -0.12), (1.7, 0.18), (1.2, 0.02), (-1.2, 0.02)]
    shape(f'hull{k}', hull, M['boat'], 0, b); stroke(f'hulll{k}', hull + [hull[0]], M['ink'], 0.018, -0.01, b)
    for r_ in range(6): shape(f'row{k}{r_}', circle_pts(0, 0, 0.06, 10), M['ink'], -0.02, b, loc=(-0.9 + r_ * 0.36, 0.11))
    for f in range(0, N, 3):
        b.rotation_euler = (0, 0.12 * math.sin(f * 0.25 + ph), 0); b.keyframe_insert('rotation_euler', frame=f)
        b.location = (x - f * 0.01, d, z + 0.08 * math.sin(f * 0.25 + ph + 1)); b.keyframe_insert('location', frame=f)

# a grande onda
GW = empty('great', (13, -3), 8)
make_wave('gw', GW, 0)
def wk(f, x, z, sc, rot):
    GW.location = (x, 8, z); GW.scale = (sc, sc, sc); GW.rotation_euler = (0, rot, 0)
    for p in ('location', 'scale', 'rotation_euler'): GW.keyframe_insert(p, frame=f)
wk(0, 13.5, -3.6, 0.5, 0.05); wk(F(0.18), 9.5, -3.0, 0.62, 0.02); wk(F(0.45), 4.4, -1.6, 0.92, -0.04)
wk(F(0.6), 2.2, -0.6, 1.18, -0.12); wk(CRASH, 0.8, 0.0, 1.45, -0.3); wk(BOOM, -1.2, 0.6, 2.3, -0.55); wk(N - 1, -6.0, -1.0, 4.2, -0.8)

# parede de espuma que varre a tela no estouro
wall = empty('wall', (16, 0), 2)
r = random.Random(3)
for i in range(130):
    x = r.uniform(-1, 7); z = r.uniform(-7, 7); rad = r.uniform(0.35, 1.2)
    shape(f'fw{i}', circle_pts(0, 0, rad, 28), M['foam'], -0.001 * i, wall, loc=(x, z))
    if r.random() < 0.6: stroke(f'fwl{i}', circle_pts(x, z, rad, 28, 0.3, 2.6), M['light'], 0.022, -0.001 * i - 0.0005, wall)
shape('fwfill', [(4, -9), (40, -9), (40, 9), (4, 9)], M['foam'], 0.05, wall)
anim_loc(wall, [(0, (16, 2, 0)), (CRASH, (16, 2, 0)), (BOOM + 3, (-4, 2, 0)), (N - 1, (-12, 2, 0))])

# borrifo: gotas brancas com contorno que estouram da crista
for i in range(70):
    d = shape(f'sp{i}', circle_pts(0, 0, rng.uniform(0.05, 0.16), 12), M['foam'], 0, None, loc=(0, 0))
    a = rng.uniform(math.radians(40), math.radians(200)); sp = rng.uniform(2.5, 8)
    ox, oz = rng.uniform(-1.5, 1.0), rng.uniform(1.5, 3.2)
    for f in range(CRASH - 2, N, 2):
        t = max(0, (f - (CRASH - 2)) / FPS)
        d.location = (ox + math.cos(a) * sp * t, 1.0, oz + math.sin(a) * sp * t - 6 * t * t)
        sc = 0.0 if f < CRASH else 1.0
        d.scale = (sc, sc, sc)
        d.keyframe_insert('location', frame=f); d.keyframe_insert('scale', frame=f)
    d.location = (0, 1, -30); d.keyframe_insert('location', frame=0); d.scale = (0, 0, 0); d.keyframe_insert('scale', frame=0)

paper('grain', (0.25, 0.17, 0.08), -5, amount=0.09, scale=90)
# moldura de impressão (vinheta de papel)
cd = cam.data
k0 = cd.ortho_scale
cd.ortho_scale = k0; cd.keyframe_insert('ortho_scale', frame=0)
cd.ortho_scale = k0 * 0.9; cd.keyframe_insert('ortho_scale', frame=CRASH)
cd.ortho_scale = k0 * 0.86; cd.keyframe_insert('ortho_scale', frame=N - 1)
rs = random.Random(5)
for f in range(0, N):
    amp = 0.0 if f < CRASH else 0.22 * max(0, 1 - (f - CRASH) / 12)
    cam.location = (rs.uniform(-1, 1) * amp, -20, rs.uniform(-1, 1) * amp); cam.keyframe_insert('location', frame=f)
still_or_anim(s, OUT)
