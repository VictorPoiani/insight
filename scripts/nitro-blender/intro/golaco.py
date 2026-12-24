"""
Golaço (Memes BR, lendária) — 2,4 s.
Estádio à noite: refletores, flashes na torcida. Cobrança de falta: a bola
sai em curva, entra em câmera lenta e (≈70 %) estufa a rede no ângulo — a
torcida explode em flashes, papel picado verde-amarelo, fogos e "GOOOL!".
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 72; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.8, 0.07, 6.5))
rng = random.Random(10)
KICK, SLOW0, SLOW1, BOOM = F(0.2), F(0.42), F(0.62), F(0.7)
CAMP = (-1.5, -3.6, -0.55)
cam = camera(CAMP, (0.2, 14, -0.2), lens=36 if PORTRAIT else 30, portrait=PORTRAIT)
scr = Screen(cam, (0.2, 14, -0.2))
G = -1.5                       # altura do gramado
GW, GH, GY = 2.5, 1.67, 14.0   # meia-largura e altura do gol, linha do gol

# céu e arquibancada
sky, sky_em = backdrop(scr, 30, [(0, (0.06, 0.09, 0.2)), (0.6, (0.015, 0.02, 0.06)), (1, (0.005, 0.005, 0.02))], size=90, center=(0, 6))
def quad(name, pts, mat):
    ob = mesh_obj(name, pts, [tuple(range(len(pts)))]); ob.data.materials.append(mat); return ob
STAND = emit_mat('stand', (0.025, 0.03, 0.06))
for k, (y0, z0, z1) in enumerate([(30, G + 0.5, G + 6.5), (34, G + 5.5, G + 12)]):
    quad(f'stand{k}', [(-45, y0, z0), (45, y0, z0), (45, y0 + 4, z1), (-45, y0 + 4, z1)], STAND)
quad('ad', [(-30, 28.5, G), (30, 28.5, G), (30, 28.5, G + 0.55), (-30, 28.5, G + 0.55)], emit_mat('adm', (0.05, 0.35, 0.12), 1.2))
quad('adl', [(-30, 28.45, G + 0.24), (30, 28.45, G + 0.24), (30, 28.45, G + 0.31), (-30, 28.45, G + 0.31)], emit_mat('adl', (1.0, 0.85, 0.1), 2.0))
# torcida: pontinhos coloridos + flashes
CROWD = [emit_mat(f'cr{i}', c, 0.12) for i, c in enumerate([(1.0, 0.85, 0.1), (0.1, 0.7, 0.2), (0.2, 0.35, 1.0), (1.0, 1.0, 1.0), (0.9, 0.2, 0.2)])]
for i in range(900):
    k = rng.random() < 0.55; y = rng.uniform(30, 34) if k else rng.uniform(34, 38)
    z = G + 0.5 + (y - 30) / 4 * 6 if k else G + 5.5 + (y - 34) / 4 * 6.5
    x = rng.uniform(-40, 40)
    bpy.ops.mesh.primitive_plane_add(size=0.16, location=(x, y - 0.05, z + 0.12)); p = bpy.context.active_object
    p.rotation_euler = (math.pi / 2, 0, 0); p.data.materials.append(CROWD[i % 5])
FL = []
for i in range(130):
    m = add_mat(f'fl{i}', (1.0, 1.0, 0.95), 0.0); k = rng.random() < 0.55
    y = rng.uniform(30, 34) if k else rng.uniform(34, 38)
    z = G + 0.5 + (y - 30) / 4 * 6 if k else G + 5.5 + (y - 34) / 4 * 6.5
    bpy.ops.mesh.primitive_circle_add(vertices=8, radius=0.09, fill_type='NGON', location=(rng.uniform(-35, 35), y - 0.1, z + 0.1))
    c = bpy.context.active_object; c.rotation_euler = (math.pi / 2, 0, 0); c.data.materials.append(m)
    st = strength(m); fs = sorted(rng.sample(range(0, N), 3)) + [BOOM + rng.randint(0, 10) for _ in range(3)]
    st.default_value = 0; st.keyframe_insert('default_value', frame=0)
    for f in fs:
        for ff, v in [(f - 1, 0.0), (f, 40.0), (f + 1, 0.0)]:
            if 0 <= ff < N: st.default_value = v; st.keyframe_insert('default_value', frame=ff)
# refletores
for sx in (-1, 1):
    for k, y in enumerate((26, 40)):
        x = sx * (24 + k * 4); top = G + 16 + k * 3
        quad(f'tw{sx}{k}', [(x - 0.25, y, G), (x + 0.25, y, G), (x + 0.25, y, top), (x - 0.25, y, top)], emit_mat('tw', (0.01, 0.012, 0.02)))
        quad(f'pan{sx}{k}', [(x - 2.2, y - 0.1, top), (x + 2.2, y - 0.1, top), (x + 2.2, y - 0.1, top + 1.6), (x - 2.2, y - 0.1, top + 1.6)], emit_mat('pan', (0.9, 0.95, 1.0), 6.0))
        glow(scr, f'fg{sx}{k}', (0.85, 0.9, 1.0), 9, 0, [(0, 0.35), (BOOM, 0.5), (N - 1, 0.4)], 2.4, x=0, y=0).location = (x, y - 0.5, top + 0.8)
# gramado listrado + linhas
GR = [emit_mat('gr0', (0.03, 0.22, 0.05), 1.0), emit_mat('gr1', (0.04, 0.29, 0.07), 1.0)]
for i in range(-4, 16):
    quad(f'gr{i}', [(-60, i * 2.5, G), (60, i * 2.5, G), (60, i * 2.5 + 2.5, G), (-60, i * 2.5 + 2.5, G)], GR[i % 2])
quad('grfar', [(-60, 37.5, G), (60, 37.5, G), (60, 28.4, G), (-60, 28.4, G)], GR[0])
LINE = emit_mat('line', (0.9, 0.95, 0.9), 1.3)
def gline(name, a, b, w=0.05):
    a, b = Vector((a[0], a[1], G + 0.005)), Vector((b[0], b[1], G + 0.005)); d = (b - a).normalized(); n = Vector((-d.y, d.x, 0)) * w
    quad(name, [a - n, b - n, b + n, a + n], LINE)
gline('gl', (-40, GY), (40, GY)); BX, BY = 13.75, GY - 11.3; SX, SY = 6.25, GY - 3.76
gline('b1', (-BX, BY), (BX, BY)); gline('b2', (-BX, BY), (-BX, GY)); gline('b3', (BX, BY), (BX, GY))
gline('s1', (-SX, SY), (SX, SY)); gline('s2', (-SX, SY), (-SX, GY)); gline('s3', (SX, SY), (SX, GY))
arc = [(math.cos(a) * 6.25, BY - 0.0 - abs(math.sin(a)) * 2.0) for a in [math.pi * (0.2 + 0.6 * i / 20) for i in range(21)]]
for i in range(20): gline(f'arc{i}', arc[i], arc[i + 1])
# gol: traves + rede (malha com deformação)
POST = emit_mat('post', (1.0, 1.0, 1.0), 2.2)
for x in (-GW, GW):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.06, depth=GH, location=(x, GY, G + GH / 2)); bpy.context.active_object.data.materials.append(POST)
bpy.ops.mesh.primitive_cylinder_add(radius=0.06, depth=2 * GW + 0.12, location=(0, GY, G + GH), rotation=(0, math.pi / 2, 0)); bpy.context.active_object.data.materials.append(POST)
NETM = emit_mat('net', (0.85, 0.9, 0.95), 0.9)
def net(name, nx, nz, P):
    V = [P(i / nx, j / nz) for j in range(nz + 1) for i in range(nx + 1)]
    Fc = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)]
    ob = mesh_obj(name, V, Fc); wf = ob.modifiers.new('wf', 'WIREFRAME'); wf.thickness = 0.018; ob.data.materials.append(NETM); return ob
DEP = 1.6
back = net('netb', 40, 14, lambda u, v: (-GW + 2 * GW * u, GY + DEP, G + GH * v * 0.85 + GH * 0.15 * v * v))
top = net('nett', 40, 8, lambda u, v: (-GW + 2 * GW * u, GY + DEP * v, G + GH))
for sx in (-1, 1): net(f'nets{sx}', 8, 14, lambda u, v, sx=sx: (sx * GW, GY + DEP * u, G + GH * v))
IMP = Vector((GW - 0.55, GY + DEP, G + GH - 0.4))
back.shape_key_add(name='base'); sk = back.shape_key_add(name='bulge')
for v in sk.data:
    d = (Vector((v.co.x, v.co.y, v.co.z)) - IMP); r2 = d.x * d.x + d.z * d.z
    v.co.y += 1.6 * math.exp(-r2 / 0.55)
for f, val in [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 2, 1.0), (BOOM + 6, 0.55), (BOOM + 10, 0.8), (BOOM + 16, 0.45), (N - 1, 0.5)]:
    sk.value = val; sk.keyframe_insert('value', frame=f)

# bola: branca com pentágonos pretos
B0 = Vector((-1.0, 1.6, G + 0.16)); B1 = Vector((GW - 0.55, GY + 0.4, G + GH - 0.4)); C1 = Vector((-3.0, 7.0, G + 2.6))
bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.16, location=B0); ball = bpy.context.active_object
ball.data.materials.append(toon_mat('ball', (0.95, 0.95, 0.95), 0.55, rim=(0.7, 0.8, 1.0)))
for p in ball.data.polygons: p.use_smooth = True
phi = (1 + 5 ** 0.5) / 2
ico = [Vector(v).normalized() for v in [(0, 1, phi), (0, -1, phi), (0, 1, -phi), (0, -1, -phi), (1, phi, 0), (-1, phi, 0), (1, -phi, 0), (-1, -phi, 0), (phi, 0, 1), (-phi, 0, 1), (phi, 0, -1), (-phi, 0, -1)]]
PENT = emit_mat('pent', (0.02, 0.02, 0.03))
for k, d in enumerate(ico):
    bpy.ops.mesh.primitive_circle_add(vertices=5, radius=0.062, fill_type='NGON', location=d * 0.161)
    pc = bpy.context.active_object; pc.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); pc.parent = ball
    pc.location = d * 0.161; pc.data.materials.append(PENT)
def warp(f):
    """tempo da bola: sai rápida, câmera lenta perto do gol, entra"""
    if f <= KICK: return 0.0
    if f >= BOOM: return 1.0
    a = (KICK, 0.0); b = (SLOW0, 0.72); c = (SLOW1, 0.86); d = (BOOM, 1.0)
    for (f0, u0), (f1, u1) in [(a, b), (b, c), (c, d)]:
        if f0 <= f <= f1:
            t = (f - f0) / (f1 - f0)
            if f0 == KICK: t = 1 - (1 - t) ** 1.6
            return u0 + (u1 - u0) * t
def bez(u): return (1 - u) ** 2 * B0 + 2 * u * (1 - u) * C1 + u * u * B1
GH_ = [add_mat(f'ghost{k}', (1.0, 1.0, 0.9), 0.0) for k in range(6)]
ghosts = []
for k in range(6):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.13 - 0.015 * k); g = bpy.context.active_object
    g.data.materials.append(GH_[k]); ghosts.append(g)
    keys(strength(GH_[k]), [(0, 0.0), (KICK, 0.0), (KICK + 2, 0.12 - 0.015 * k), (SLOW0, 0.2 - 0.025 * k), (BOOM, 0.12), (BOOM + 2, 0.0)])
for f in range(0, N):
    u = warp(f); p = bez(u)
    if f > BOOM: p = B1 + Vector((0, min(1.0, (f - BOOM) * 0.25) * 1.0, -min(1.3, (f - BOOM) ** 2 * 0.02)))
    ball.location = p; ball.rotation_euler = (u * 30, u * 9, -u * 22); ball.keyframe_insert('location', frame=f); ball.keyframe_insert('rotation_euler', frame=f)
    for k, g in enumerate(ghosts):
        g.location = bez(warp(f - (k + 1) * 0.7)) if f <= BOOM else p; g.keyframe_insert('location', frame=f)
# chute: anel de impacto e tufo de grama
shockwave(scr, (1.0, 1.0, 0.9), KICK, KICK + 7, 0.1, 1.2, 1.2, 0.012, tilt=(0, 0, 0)).location = B0 + Vector((0, 0, -0.14))
for ob in burst(scr, 18, [(0.2, 0.6, 0.15), (0.4, 0.8, 0.2)], KICK, KICK + 10, dist=(0.3, 0.9), size=(0.01, 0.025), strength_=1.5, seed=3, origin=(0, 0, 0), gravity=0.4):
    ob.delta_location = B0 - scr(0, 0, 0)
# estouro do gol
glow(scr, 'goalflash', (1.0, 0.95, 0.7), 7, 0, [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 1, 1.2), (BOOM + 8, 0.2), (N - 1, 0.1)], 2.0).location = B1 + Vector((0, 0.6, 0))
glow(scr, 'flash', (1.0, 0.95, 0.75), 30, -10, [(0, 0.0), (BOOM, 0.0), (BOOM + 2, 0.25), (BOOM + 7, 0.05), (N - 1, 0.0)], 1.6)
# fogos dos dois lados do gol
for sx in (-1, 1):
    for k in range(3):
        o = Vector((sx * (5 + k * 3.5), 29, G + 0.6))
        b = burst(scr, 26, [(1.0, 0.85, 0.15), (0.2, 0.9, 0.3), (1.0, 1.0, 0.9)], BOOM + 1 + k * 2, N - 1, dist=(3, 7), size=(0.07, 0.13), strength_=8, seed=40 + k + (sx > 0) * 10, origin=(0, 0, 0), spread=(math.pi * 0.3, math.pi * 0.7), gravity=1.2, stretch=2.5)
        for ob in b:
            ob.delta_location = o - scr(0, 0, 0)
# GOOOL!
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-BoldOblique.ttf'
TS = 0.95 if PORTRAIT else 1.25
TXT = empty('txtroot', (0, 0), 0); TXT.location = scr(0, 0.45 if not PORTRAIT else 0.7, -3.0)
yel = text3d(scr, 'GOOOL!', FONT, TS, 0, 0, 0, (1.0, 0.82, 0.05), 2.2); yel.location = (0, 0, 0); yel.rotation_euler = (0, 0, 0); yel.parent = TXT
grn = text3d(scr, 'GOOOL!', FONT, TS, 0, 0, 0, (0.02, 0.4, 0.12), 1.4); grn.location = (0.06, -0.06, -0.03); grn.rotation_euler = (0, 0, 0); grn.parent = TXT
TXT.rotation_euler = cam.rotation_euler.copy()
for f, sc in [(0, 0.0), (BOOM, 0.0), (BOOM + 2, 1.35), (BOOM + 5, 0.92), (BOOM + 8, 1.04), (BOOM + 11, 1.0), (N - 1, 1.06)]:
    TXT.scale = (sc,) * 3; TXT.keyframe_insert('scale', frame=f)
# papel picado verde-amarelo caindo na frente
CF = [emit_mat(f'cf{i}', c, 1.5) for i, c in enumerate([(1.0, 0.85, 0.05), (0.05, 0.65, 0.2), (0.15, 0.3, 1.0), (1.0, 1.0, 1.0)])]
for i in range(150):
    ob = plane(f'cf{i}'); ob.data.materials.append(CF[i % 4]); w, h = rng.uniform(0.025, 0.04), rng.uniform(0.04, 0.07)
    x0, z0, d = rng.uniform(-4, 4), rng.uniform(1.2, 3.5), rng.uniform(-2.5, 1.0); t0 = BOOM + rng.randint(0, 6)
    vz = rng.uniform(0.05, 0.11); sw = rng.uniform(0, 6); spin = (rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5))
    for f in range(0, N):
        u = max(0, f - t0)
        ob.location = scr(x0 + 0.25 * math.sin(f * 0.3 + sw), z0 - vz * u - (0 if f >= t0 else 0), d)
        ob.scale = (w, h, 1) if f >= t0 else (0, 0, 0); ob.rotation_euler = (spin[0] * u + 1, spin[1] * u, spin[2] * u)
        for pth in ('location', 'scale', 'rotation_euler'): ob.keyframe_insert(pth, frame=f)
camera_move(cam, [(0, 0.0), (KICK, 0.3), (SLOW0, 5.0), (SLOW1, 7.5), (BOOM, 8.6), (N - 1, 9.2)], shake=(BOOM, BOOM + 9, 0.06))
still_or_anim(s, OUT)
