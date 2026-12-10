"""
Dragão Ancestral (RPG, lendária) — 2,6 s.
Brasas sobem no escuro; um olho reptiliano gigante se abre e a pupila em fenda
se estreita. Corte: o dragão no pico abre as asas contra o céu em chamas, a
garganta acende e (≈70 %) ele cospe fogo na câmera; fica um círculo de runas.
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 78; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.75, 0.08, 6.5))
rng = random.Random(77)
cam = camera((0, -12, 0.3), (0, 0, 0.3), lens=34 if PORTRAIT else 40, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.3))
OPEN0, SLIT, CUT, WING0, WING1, REAR, BOOM = F(0.06), F(0.27), F(0.36), F(0.38), F(0.54), F(0.58), F(0.7)

def show(ob, t0, t1=None):
    key(ob, 'scale', 0, (0, 0, 0) if t0 > 0 else (1, 1, 1), 'CONSTANT')
    if t0 > 0: key(ob, 'scale', t0, (1, 1, 1), 'CONSTANT')
    if t1 is not None: key(ob, 'scale', t1, (0, 0, 0), 'CONSTANT')

# ---------- PLANO 1: o olho ----------
EYE = empty('eyeset', (0, 0.3), 3)
ESC = 0.95 if PORTRAIT else 1.4
EYE.scale = (ESC,) * 3
shape('eyebg', [(-25, -25), (25, -25), (25, 25), (-25, 25)], emit_mat('ebg', (0.012, 0.004, 0.003)), 3, EYE)
def upper(x): return 1.75 * max(0, math.cos(x / 4.2 * math.pi / 2)) ** 0.75
def lower(x): return -1.45 * max(0, math.cos(x / 4.2 * math.pi / 2)) ** 0.85
XS = [-4.2 + i * 8.4 / 60 for i in range(61)]
# globo âmbar
shape('sclera', [(x, upper(x)) for x in XS] + [(x, lower(x)) for x in reversed(XS)], emit_mat('scl', (0.32, 0.09, 0.01), 1.0), 1.2, EYE)
shape('iris0', circle_pts(0, 0.1, 1.7, 96), emit_mat('ir0', (0.4, 0.1, 0.005), 1.0), 1.1, EYE)
IR = emit_mat('ir1', (1.0, 0.55, 0.06), 1.0)
keys(strength(IR), [(0, 0.35), (SLIT - 4, 0.6), (SLIT, 1.1), (CUT, 0.95)])
shape('iris1', circle_pts(0, 0.1, 1.45, 96), IR, 1.0, EYE)
shape('iris2', circle_pts(0, 0.1, 0.85, 96), emit_mat('ir2', (1.0, 0.7, 0.2), 0.9), 0.95, EYE)
STR = emit_mat('str', (0.6, 0.18, 0.01), 1.0)
for i in range(40):
    a = i / 40 * math.tau + rng.uniform(-0.04, 0.04); r0 = rng.uniform(0.55, 0.8); r1 = rng.uniform(1.2, 1.6)
    stroke(f'stri{i}', [(math.cos(a) * r0, 0.1 + math.sin(a) * r0), (math.cos(a) * r1, 0.1 + math.sin(a) * r1)], STR, 0.018, 0.9, EYE)
pup = empty('pupil', (0, 0.1), 0.85, EYE)
U = [(-math.pi / 2 + math.pi * k / 40) for k in range(41)]
shape('pupd', [(0.42 * math.cos(u), 1.75 * math.sin(u)) for u in U] + [(-0.42 * math.cos(u), 1.75 * math.sin(u)) for u in reversed(U)], emit_mat('pupm', (0.0, 0.0, 0.0)), 0, pup)
for f, sx in [(0, 1.0), (SLIT - 3, 1.05), (SLIT + 2, 0.22), (CUT, 0.2)]:
    pup.scale = (sx, 1, 1); pup.keyframe_insert('scale', frame=f)
glare = add_mat('glare', (1.0, 0.95, 0.85), 0.9)
shape('glare', circle_pts(-0.6, 0.75, 0.18, 24), glare, 0.8, EYE)
# pálpebras escamosas
SKIN = emit_mat('skin', (0.018, 0.006, 0.004)); SCALE = emit_mat('scalem', (0.09, 0.03, 0.015), 1.0)
RIMM = add_mat('rim', (1.0, 0.4, 0.05), 0.0)
keys(strength(RIMM), [(0, 0.0), (SLIT - 5, 0.0), (SLIT, 1.0), (CUT, 1.3)])
lids = []
for sg in (1, -1):
    lid = empty(f'lid{sg}', (0, 0), 0.5 if sg > 0 else 0.6, EYE)
    edge = [(x, upper(x) if sg > 0 else lower(x)) for x in XS]
    far = 9 * sg
    shape(f'lidm{sg}', [(-12, far), (-12, -0.4 * sg), (-4.6, -0.4 * sg), (-4.2, 0)] + edge + [(4.2, 0), (4.6, -0.4 * sg), (12, -0.4 * sg), (12, far)], SKIN, 0, lid)
    stroke(f'lidr{sg}', edge, RIMM, 0.03, -0.02, lid, smooth=True)
    for row in range(1, 9):
        for k in range(-9, 10):
            x = k * 0.75 + (0.37 if row % 2 else 0); off = row * 0.55
            ze = (upper(x) if sg > 0 else lower(x)) if abs(x) < 4.2 else 0
            z = ze + sg * (off + 0.1)
            stroke(f'sc{sg}{row}{k}', [(x - 0.36 + 0.36 * (1 - math.cos(t / 6 * math.pi)), z - sg * 0.22 * math.sin(t / 6 * math.pi)) for t in range(7)], SCALE, 0.014, -0.01, lid)
    lids.append((lid, sg))
for lid, sg in lids:
    d = 1.75 if sg > 0 else 1.45
    for f, u in [(0, 1.0), (OPEN0, 1.0), (OPEN0 + 6, 0.55), (OPEN0 + 9, 0.62), (SLIT - 2, 0.0), (CUT, -0.05)]:
        lid.location = (0, 0.5 if sg > 0 else 0.6, -sg * d * u); lid.keyframe_insert('location', frame=f)
for f, sc in [(0, ESC * 0.92), (CUT, ESC * 1.08)]:
    EYE.scale = (sc,) * 3; EYE.keyframe_insert('scale', frame=f)
key(EYE, 'location', 0, (0, 3, 0.3), 'CONSTANT'); key(EYE, 'location', CUT, (0, 200, 0.3), 'CONSTANT')

# brasas que sobem (os dois planos)
EMB = [emit_mat(f'emb{i}', c, 5.0) for i, c in enumerate([(1.0, 0.45, 0.05), (1.0, 0.7, 0.2), (1.0, 0.3, 0.02)])]
for i in range(70):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.015, 0.04)); e = bpy.context.active_object
    e.data.materials.append(EMB[i % 3])
    x0, z0, d = rng.uniform(-8, 8), rng.uniform(-6, 2), rng.uniform(-2, 6); sp = rng.uniform(0.05, 0.12); ph = rng.uniform(0, 6)
    for f in range(0, N, 2):
        z = z0 + sp * f
        if z > 6: z -= 12
        e.location = scr(x0 + 0.3 * math.sin(f * 0.2 + ph), z, d); e.keyframe_insert('location', frame=f)
        fl = 0.6 + 0.4 * math.sin(f * 0.9 + ph); e.scale = (fl,) * 3; e.keyframe_insert('scale', frame=f)

# ---------- PLANO 2: o dragão no pico ----------
WIDE = empty('wide', (0, 0), 0)
key(WIDE, 'location', 0, (0, 300, 0), 'CONSTANT'); key(WIDE, 'location', CUT, (0, 0, 0), 'CONSTANT')
sky, sky_em = backdrop(scr, 16, [(0, (0.9, 0.25, 0.03)), (0.35, (0.35, 0.05, 0.03)), (0.75, (0.06, 0.01, 0.03)), (1, (0.01, 0.003, 0.01))], size=46, center=(0, -4))
sky.parent = WIDE
keys(sky_em.inputs['Strength'], [(0, 0.8), (CUT, 0.8), (BOOM - 4, 1.1), (BOOM, 1.5), (N - 1, 1.1)])
SM = billboard_mat('smoke', (0.5, 0.12, 0.04), noise=dict(scale=1.8, detail=8, lo=0.48, hi=0.78, w=[(0, 0), (N - 1, 1.2)]), strength_=0.35)[0]
for i in range(6):
    c = card(scr, f'smk{i}', SM, rng.uniform(-6, 6), rng.uniform(1, 4), 11 - i, 6, 2.5); c.parent = WIDE
SIL = emit_mat('sil', (0.005, 0.002, 0.003)); SIL2 = emit_mat('sil2', (0.05, 0.012, 0.01)); SIL3 = emit_mat('sil3', (0.018, 0.005, 0.004))
def ridge(name, base, amp, seed, depth, mat):
    r = random.Random(seed); pts = [(-16, -12)]; z = base
    for i in range(81):
        x = -16 + i * 0.4; z = base + amp * (math.sin(x * 0.5 + seed) * 0.5 + math.sin(x * 1.3 + seed * 2) * 0.25) + r.uniform(-0.1, 0.1)
        pts.append((x, z))
    shape(name, pts + [(16, -12)], mat, depth, WIDE)
ridge('mtn2', -1.4, 1.1, 3, 9, SIL2)
# pico central (o dragão pousa nele)
PK = [(-7, -9), (-3.2, -2.6), (-1.9, -1.9), (-0.9, -1.25), (0.4, -0.95), (1.2, -1.1), (2.0, -1.6), (3.4, -2.4), (7, -9)]
DS = 0.8 if PORTRAIT else 1.12
DRG = empty('dragon', (0.15, -0.2 if PORTRAIT else -0.45), 4, WIDE); DRG.scale = (DS,) * 3
shape('peak', PK, SIL, 0.3, DRG)
lava = add_mat('lava', (1.0, 0.3, 0.02), 0.7)
for k in range(4):
    x0 = rng.uniform(-2.5, 2.5); pts = [(x0, -1.6)]
    for j in range(5): pts.append((pts[-1][0] + rng.uniform(-0.35, 0.35), pts[-1][1] - rng.uniform(0.35, 0.6)))
    stroke(f'lava{k}', pts, lava, 0.012, 0.25, DRG)
# corpo, cauda, patas
shape('body', [(-1.5, -1.05), (-1.25, -0.55), (-0.6, -0.15), (0.3, 0.0), (0.95, -0.15), (1.25, -0.55), (1.1, -1.0), (0.3, -1.05)], SIL, 0, DRG)
stroke('tail', [(-1.3, -0.85), (-2.0, -1.3), (-2.6, -1.75), (-3.3, -2.1), (-3.9, -2.15)], SIL, 0.12, 0.0, DRG, smooth=True)
shape('tailtip', [(-3.85, -2.0), (-4.35, -2.2), (-3.85, -2.32)], SIL, 0, DRG)
for x in (-1.0, 0.9):
    shape(f'leg{x}', [(x - 0.25, -0.6), (x + 0.25, -0.6), (x + 0.3, -1.15), (x + 0.45, -1.25), (x - 0.3, -1.25)], SIL, -0.01, DRG)
# asas (atrás e na frente), dobradas -> abertas
def wing(name, depth, mat, flip=1):
    root = empty(name, (0.0, -0.05), depth, DRG)
    wr = (-1.8, 2.6)
    tips = [(-3.9, 2.75), (-4.0, 1.55), (-3.35, 0.45), (-2.4, -0.25), (-1.2, -0.5)]
    mem = [(0, 0.1), (-0.9, 1.35), wr, (-2.9, 2.95)]
    for a, b in zip(tips[:-1], tips[1:]):
        c = ((a[0] + b[0]) / 2 * 0.62 + wr[0] * 0.38, (a[1] + b[1]) / 2 * 0.62 + wr[1] * 0.38)
        for k in range(9):
            u = k / 8; mem.append(((1 - u) ** 2 * a[0] + 2 * u * (1 - u) * c[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * c[1] + u * u * b[1]))
    mem += [(-0.4, -0.25)]
    shape(name + 'm', [(x * flip, z) for x, z in mem], mat, 0, root)
    for k, tp in enumerate(tips):
        mid = ((wr[0] + tp[0]) / 2 + 0.1, (wr[1] + tp[1]) / 2 + 0.12)
        stroke(name + f'b{k}', [(wr[0] * flip, wr[1]), (mid[0] * flip, mid[1]), (tp[0] * flip, tp[1])], mat, 0.03 - 0.003 * k, -0.01, root, smooth=True)
    stroke(name + 'arm', [(0, 0.1), (-0.9 * flip, 1.35), (wr[0] * flip, wr[1]), (-2.9 * flip, 2.95), (tips[0][0] * flip, tips[0][1])], mat, 0.06, -0.01, root)
    shape(name + 'claw', [(wr[0] - 0.05, wr[1]), (wr[0] + 0.05, wr[1] + 0.35), (wr[0] + 0.12, wr[1] + 0.02)], mat, -0.01, root)
    return root
WB = wing('wingB', 0.2, SIL3, 1); WF = wing('wingF', -0.05, SIL, 1)
for wg, off in [(WF, 0.0), (WB, 0.42)]:
    for f, rot, sc in [(0, -1.2, 0.35), (CUT, -1.2, 0.35), (WING0 + 2, -0.9, 0.5), (WING1 - 3, 0.08, 1.05), (WING1, 0.0, 1.0), (REAR + 2, -0.05, 1.0), (BOOM, 0.12, 1.06), (BOOM + 6, 0.0, 1.0)]:
        wg.rotation_euler = (0, rot + off, 0); wg.scale = (sc * (0.85 if off else 1), 1, sc * (0.85 if off else 1))
        wg.keyframe_insert('rotation_euler', frame=f); wg.keyframe_insert('scale', frame=f)
# pescoço + cabeça (gira para trás e depois ataca)
NK = empty('neck', (0.95, -0.2), -0.02, DRG)
shape('neckm', [(-0.25, 0), (0.25, 0.05), (0.55, 0.7), (0.75, 1.35), (0.7, 1.75), (0.35, 1.75), (0.3, 1.3), (0.05, 0.6)], SIL, 0, NK)
HD = empty('head', (0.55, 1.65), 0, NK)
shape('headm', [(-0.25, -0.2), (0.25, 0.25), (0.55, 0.3), (1.1, 0.12), (1.35, 0.0), (1.3, -0.1), (0.85, -0.08), (0.5, -0.25), (0.05, -0.35)], SIL, 0, HD)
JAW = empty('jaw', (0.3, -0.2), 0, HD)
shape('jawm', [(0, 0), (0.95, -0.02), (0.75, -0.18), (0.2, -0.22)], SIL, 0, JAW)
for k, (a, b) in enumerate([((-0.1, 0.15), (-0.75, 0.75)), ((0.05, 0.22), (-0.55, 0.95))]):
    shape(f'horn{k}', [(a[0], a[1] - 0.07), (b[0], b[1]), (a[0] + 0.18, a[1] + 0.05)], SIL, 0, HD)
BACK = [(-0.25, 0), (0.05, 0.6), (0.3, 1.3), (0.35, 1.75)]
for k in range(7):
    u = 0.12 + k / 7 * 0.85; seg = min(int(u * 3), 2); v = u * 3 - seg
    (ax, az), (bx, bz) = BACK[seg], BACK[seg + 1]; x, z = ax + (bx - ax) * v, az + (bz - az) * v
    nx, nz = -(bz - az), (bx - ax); ln = math.hypot(nx, nz); nx, nz = nx / ln, nz / ln; h = 0.26 - 0.015 * k
    shape(f'spike{k}', [(x + (bx - ax) / ln * -0.09, z + (bz - az) / ln * -0.09), (x + nx * h - 0.06, z + nz * h - 0.04), (x + (bx - ax) / ln * 0.09, z + (bz - az) / ln * 0.09)], SIL, 0.01, NK)
DEYE = add_mat('deye', (1.0, 0.75, 0.1), 0.0)
keys(strength(DEYE), [(0, 0.0), (CUT, 0.0), (CUT + 3, 5.0), (N - 1, 5.0)])
shape('deye', [(0.45, 0.05), (0.7, 0.1), (0.62, 0.0)], DEYE, -0.02, HD)
THR = add_mat('throat', (1.0, 0.4, 0.05), 0.0)
keys(strength(THR), [(0, 0.0), (REAR, 0.0), (BOOM - 2, 3.0), (BOOM + 4, 1.0), (N - 1, 0.4)])
stroke('throat', [(0.1, 0.2), (0.35, 0.8), (0.6, 1.35), (0.75, 1.6)], THR, 0.04, -0.03, NK, smooth=True)
for f, r in [(0, 0.0), (WING1, 0.0), (REAR, 0.35), (BOOM - 2, 0.45), (BOOM, -0.12), (BOOM + 5, -0.05), (N - 1, -0.02)]:
    NK.rotation_euler = (0, r, 0); NK.keyframe_insert('rotation_euler', frame=f)
for f, r in [(0, 0.0), (WING1, 0.0), (REAR, 0.25), (BOOM - 2, 0.3), (BOOM, -0.15), (N - 1, -0.1)]:
    HD.rotation_euler = (0, r, 0); HD.keyframe_insert('rotation_euler', frame=f)
for f, r in [(0, 0.0), (REAR, 0.0), (BOOM - 2, -0.25), (BOOM, -0.55), (N - 1, -0.45)]:
    JAW.rotation_euler = (0, -r, 0); JAW.keyframe_insert('rotation_euler', frame=f)
# rugido: o corpo todo afunda e sobe
for f, z in [(0, 0), (REAR, 0.0), (BOOM - 2, -0.06), (BOOM, 0.08), (BOOM + 4, 0.0)]:
    DRG.location.z = (-0.2 if PORTRAIT else -0.45) + z; DRG.keyframe_insert('location', index=2, frame=f)

# ---------- BAFORADA ----------
MX, MZ = (0.15 + (0.95 + 0.55 + 1.2) * DS, (-0.2 if PORTRAIT else -0.45) + (1.65 + 0.0) * DS)
FIRE = [(0.0, (0.05, 0.0, 0.0, 0.0)), (0.18, (0.35, 0.02, 0.0, 0.85)), (0.42, (0.95, 0.18, 0.02, 1)),
        (0.7, (1.0, 0.55, 0.08, 1)), (0.9, (1.0, 0.88, 0.45, 1)), (1.0, (1.0, 1.0, 0.9, 1))]
fm, fg = polar_fire('breath', 0.05, 1.6, FIRE, [(0, 0), (N - 1, 4.0)], [(0, 0), (N - 1, -3.0)], k_ang=2.6, k_rad=2.4, strength_=1.8, edge=0.36, scale=1.5)
fd = disc('breath', 0.0, 1.8, 160); fd.data.materials.append(fm)
keys(fg.inputs[1], [(0, 0.0), (BOOM - 2, 0.0), (BOOM, 1.4), (BOOM + 6, 1.3), (BOOM + 10, 0.7), (BOOM + 12, 0.0)])
for f, sc, d, x, z in [(0, 0.0, 3.5, MX, MZ), (BOOM - 2, 0.05, 3.5, MX, MZ), (BOOM, 0.6, 2.5, MX * 0.8, MZ * 0.8), (BOOM + 5, 3.0, -3.0, MX * 0.3, MZ * 0.3), (BOOM + 11, 5.0, -10.5, 0, 0), (N - 1, 5.0, -11.5, 0, 0)]:
    fd.location = scr(x, z, d); fd.scale = (sc,) * 3
    fd.keyframe_insert('location', frame=f); fd.keyframe_insert('scale', frame=f)
scr.face(fd)
glow(scr, 'mouthg', (1.0, 0.55, 0.1), 2.0, 3.3, [(0, 0.0), (REAR, 0.0), (BOOM - 2, 0.6), (BOOM, 1.2), (BOOM + 6, 0.2), (N - 1, 0.0)], 2.2, x=MX, y=MZ)
glow(scr, 'flash', (1.0, 0.5, 0.12), 16, -1, [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 3, 0.2), (BOOM + 10, 0.1), (N - 1, 0.04)], 1.8)
burst(scr, 80, [(1.0, 0.5, 0.05), (1.0, 0.8, 0.3), (1.0, 0.3, 0.02)], BOOM + 1, N - 1, dist=(3, 11), size=(0.02, 0.05), strength_=6.0, seed=8, origin=(MX * 0.6, MZ * 0.6, 1.0), stretch=2.5, gravity=-0.6)
shockwave(scr, (1.0, 0.6, 0.15), BOOM + 9, BOOM + 20, 1.5, 12, 0.5, 0.03, 0.5)
# runas douradas depois do fogo
rc, rmat = magic_circle(scr, 'runes', 3.9 if not PORTRAIT else 3.0, (1.0, 0.72, 0.2), 0.0, depth=6.5, ticks=72, glyphs=16)
rc.location = scr(-0.5, 0.9 if not PORTRAIT else 0.7, 6.5)
keys(strength(rmat), [(0, 0.0), (BOOM + 4, 0.0), (BOOM + 10, 2.2), (N - 1, 1.6)])
for f, sc in [(0, 0.6), (BOOM + 4, 0.6), (BOOM + 12, 1.0), (N - 1, 1.04)]:
    rc.scale = (sc,) * 3; rc.keyframe_insert('scale', frame=f)
from mathutils import Matrix
q0 = rc.rotation_euler.to_quaternion(); rc.rotation_mode = 'QUATERNION'
for f in range(0, N, 2):
    rc.rotation_quaternion = q0 @ Matrix.Rotation(0.9 * f / (N - 1), 4, 'Z').to_quaternion(); rc.keyframe_insert('rotation_quaternion', frame=f)
camera_move(cam, [(0, 0.0), (CUT - 1, 0.8), (CUT, 0.0), (BOOM, 1.4), (N - 1, 2.0)], shake=(BOOM, BOOM + 10, 0.12))
still_or_anim(s, OUT)
