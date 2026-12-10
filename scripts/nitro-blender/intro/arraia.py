"""
Arraiá (Datas, lendária) — 2,4 s.
Noite de São João na vila: varais de bandeirinhas tremulam, a fogueira pega e
cresce, a quadrilha dança em volta em silhueta, rojões sobem e (≈70 %) o céu
estoura em fogos enquanto a fogueira solta uma chuva de fagulhas.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 72; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.8, 0.07, 6.5))
rng = random.Random(2406)
cam = camera((0, -12, 0.3), (0, 0, 0.3), lens=50 if PORTRAIT else 40, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.3))
IGN, LAUNCH, BOOM = F(0.1), F(0.48), F(0.7)
GROUND = -2.2
FX, FZ = 0.0, -2.3        # fogueira

sky, sky_em = backdrop(scr, 16, [(0, (0.12, 0.05, 0.15)), (0.45, (0.04, 0.02, 0.1)), (1, (0.008, 0.006, 0.03))], size=46, center=(0, -2))
keys(sky_em.inputs['Strength'], [(0, 0.8), (BOOM, 1.35), (N - 1, 1.1)])
starfield(scr, 110, depth=(13, 15), spread=14, size=(0.006, 0.016), strength_=1.6, seed=6)
shape('moon', circle_pts(-5.2, 3.6, 0.55, 48), emit_mat('moonm', (1.0, 0.9, 0.7), 1.6), 14)
glow(scr, 'moong', (1.0, 0.8, 0.55), 3, 14.1, [(0, 0.3), (N - 1, 0.3)], 2.0, x=-5.2, y=3.6)
# vila: igrejinha e casinhas
SIL = emit_mat('sil', (0.012, 0.006, 0.018)); WIN = add_mat('win', (1.0, 0.65, 0.25), 1.6)
shape('hill', [(-16, -12)] + [(-16 + i * 0.5, -1.3 + 0.25 * math.sin(i * 0.4)) for i in range(65)] + [(16, -12)], SIL, 9)
def house(name, x, w, h, depth, roof=0.5):
    zb = -1.3 + 0.25 * math.sin((x + 16) / 0.5 * 0.4) - 0.05
    shape(name, [(x - w, zb), (x + w, zb), (x + w, zb + h), (x + w + 0.12, zb + h), (x, zb + h + roof), (x - w - 0.12, zb + h)], SIL, depth)
    for k in range(int(w * 2)):
        wx = x - w + 0.3 + k * 0.6
        if wx < x + w - 0.15 and rng.random() < 0.7:
            shape(f'{name}w{k}', [(wx - 0.09, zb + h * 0.35), (wx + 0.09, zb + h * 0.35), (wx + 0.09, zb + h * 0.62), (wx - 0.09, zb + h * 0.62)], WIN, depth - 0.01)
for i, (x, w, h) in enumerate([(-7.5, 0.9, 0.8), (-5.8, 0.6, 0.6), (4.6, 0.8, 0.7), (6.3, 0.7, 0.9), (8.2, 0.9, 0.6)]):
    house(f'h{i}', x, w, h, 8.9)
cx = -3.2; zb = -1.3 + 0.25 * math.sin((cx + 16) / 0.5 * 0.4) - 0.05
shape('church', [(cx - 0.7, zb), (cx + 0.7, zb), (cx + 0.7, zb + 1.2), (cx + 0.25, zb + 1.2), (cx + 0.25, zb + 2.1), (cx, zb + 2.6), (cx - 0.25, zb + 2.1), (cx - 0.25, zb + 1.2), (cx - 0.7, zb + 1.2)], SIL, 8.9)
stroke('cross1', [(cx, zb + 2.6), (cx, zb + 3.05)], SIL, 0.03, 8.88); stroke('cross2', [(cx - 0.15, zb + 2.88), (cx + 0.15, zb + 2.88)], SIL, 0.03, 8.88)
shape('chw', circle_pts(cx, zb + 1.75, 0.13, 20), WIN, 8.88)
shape('ground', [(-16, GROUND + 0.05), (16, GROUND + 0.05), (16, -12), (-16, -12)], emit_mat('gnd', (0.03, 0.012, 0.02), 1.0), 3)

# ---------- bandeirinhas ----------
FLAGC = [(1.0, 0.15, 0.2), (1.0, 0.8, 0.1), (0.1, 0.55, 1.0), (0.1, 0.8, 0.35), (1.0, 0.45, 0.05), (0.85, 0.2, 0.9)]
FM = [emit_mat(f'fl{i}', c, 1.0) for i, c in enumerate(FLAGC)]
LIT = add_mat('flaglit', (1.0, 0.6, 0.2), 0.0)
keys(strength(LIT), [(0, 0.0), (IGN, 0.0), (BOOM - 4, 0.15), (BOOM, 0.5), (BOOM + 6, 0.2), (N - 1, 0.18)])
CORD = emit_mat('cord', (0.15, 0.1, 0.08), 1.0)
XS = 9 if not PORTRAIT else 4.2; ZF = 4.4 if not PORTRAIT else 3.6
for li, (xa, za, xb, zb_, sag, d) in enumerate([(-XS, ZF, 0.4, ZF + 0.2, 0.9, 2.6), (-0.4, ZF + 0.1, XS, ZF - 0.1, 0.9, 2.6)]):
    n = 14 if not PORTRAIT else 9
    pts = [(xa + (xb - xa) * u, za + (zb_ - za) * u - sag * 4 * u * (1 - u)) for u in [i / 40 for i in range(41)]]
    stroke(f'cord{li}', pts, CORD, 0.012, d)
    for k in range(n):
        u = (k + 0.5) / n; x = xa + (xb - xa) * u; z = za + (zb_ - za) * u - sag * 4 * u * (1 - u)
        root = empty(f'flag{li}_{k}', (x, z), d - 0.01)
        sz = 0.28 if li < 2 else 0.22
        shape(f'flagm{li}_{k}', [(-sz, 0), (sz, 0), (sz, -sz * 2.2), (0, -sz * 1.5), (-sz, -sz * 2.2)], FM[(k + li) % len(FM)], 0, root)
        shape(f'flagl{li}_{k}', [(-sz, 0), (sz, 0), (sz, -sz * 2.2), (0, -sz * 1.5), (-sz, -sz * 2.2)], LIT, -0.005, root)
        ph = rng.uniform(0, 6)
        for f in range(0, N, 2):
            gust = 1.0 + (1.8 if f >= BOOM else 0.0) * math.exp(-max(0, f - BOOM) / 10)
            root.rotation_euler = (0, 0.12 * gust * math.sin(f * 0.35 + ph + u * 6), 0)
            root.scale = (1, 1, 1 - 0.18 * gust * abs(math.sin(f * 0.3 + ph)))
            root.keyframe_insert('rotation_euler', frame=f); root.keyframe_insert('scale', frame=f)
# lanternas de papel penduradas
for k, (x, z) in enumerate([(-6.8, 2.2), (6.9, 2.1)]):
    if PORTRAIT and abs(x) > 5: continue
    root = empty(f'lan{k}', (x, z), 2.0)
    stroke(f'lans{k}', [(0, 0.5), (0, 0.12)], CORD, 0.008, 0, root)
    lm = add_mat(f'lan{k}', (1.0, 0.55, 0.15), 0.0)
    keys(strength(lm), [(0, 0.3), (IGN, 0.5), (BOOM, 2.0), (N - 1, 1.2)])
    shape(f'lanb{k}', [(math.cos(a) * 0.22 * (1 + 0.15 * abs(math.cos(a * 4))), math.sin(a) * 0.32 - 0.2) for a in [i / 40 * math.tau for i in range(40)]], lm, 0, root)
    glow(scr, f'lang{k}', (1.0, 0.55, 0.15), 1.4, 2.0, [(0, 0.2), (BOOM, 0.7), (N - 1, 0.45)], 2.2, x=x, y=z - 0.2)
    ph = rng.uniform(0, 6)
    for f in range(0, N, 3):
        root.rotation_euler = (0, 0.08 * math.sin(f * 0.25 + ph), 0); root.keyframe_insert('rotation_euler', frame=f)

# ---------- fogueira ----------
LOG = emit_mat('log', (0.06, 0.025, 0.012), 1.0)
for k, (a, l) in enumerate([(0.5, 1.2), (-0.5, 1.2), (0.25, 1.1), (-0.25, 1.1), (0.0, 1.0)]):
    root = empty(f'log{k}', (FX, FZ), 1.5 - k * 0.01); root.rotation_euler = (0, a, 0)
    shape(f'logm{k}', [(-0.08, 0), (0.08, 0), (0.06, l), (-0.06, l)], LOG, 0, root)
EMB = add_mat('ember', (1.0, 0.35, 0.05), 0.0)
keys(strength(EMB), [(0, 0.0), (IGN, 0.0), (IGN + 4, 2.0), (BOOM, 4.0), (N - 1, 2.5)])
shape('embers', [(math.cos(a) * 0.75, FZ + 0.05 + math.sin(a) * 0.12) for a in [i / 30 * math.tau for i in range(30)]], EMB, 1.45)
fire_sz = [(0, 0.0), (IGN, 0.0), (IGN + 5, 0.35), (LAUNCH, 0.8), (BOOM - 2, 0.9), (BOOM, 1.35), (BOOM + 8, 1.05), (N - 1, 1.0)]
def fsz(f):
    for (fa, va), (fb, vb) in zip(fire_sz, fire_sz[1:]):
        if fa <= f <= fb: return va + (vb - va) * (f - fa) / max(1, fb - fa)
    return fire_sz[-1][1]
FLX = [(-0.42, 0.55, 0.3), (-0.2, 0.85, 0.32), (0.0, 1.15, 0.36), (0.22, 0.9, 0.32), (0.45, 0.6, 0.28), (-0.08, 0.7, 0.5), (0.1, 0.65, 0.5)]
for k, (ox, hh, ww) in enumerate(FLX):
    core = k >= 5
    m, g = billboard_mat(f'fire{k}', (1, 0.5, 0.1), noise=dict(scale=3.2 + k * 0.2, detail=6, lo=0.4, hi=0.7, w=[(0, k * 2.0), (N - 1, k * 2.0 + 7.0)]), strength_=0.0,
                         ramp=[(1.0, 0.9, 0.55), (1.0, 0.55, 0.1)] if core else [(1.0, 0.55, 0.1), (0.8, 0.08, 0.01)])
    keys(g.inputs[1], [(0, 0.0), (IGN, 0.0), (IGN + 3, 1.4), (BOOM, 2.4), (N - 1, 1.7)] if not core else [(0, 0.0), (IGN, 0.0), (IGN + 3, 0.9), (BOOM, 1.6), (N - 1, 1.1)])
    c = card(scr, f'fire{k}', m, FX + ox, FZ + 0.9, 1.3 - k * 0.02, 0.9, 1.6)
    for f in range(0, N, 2):
        z = max(fsz(f), 0.01); c.scale = (ww * z, hh * 1.25 * z * (1 + 0.12 * math.sin(f * 0.9 + k * 1.7)), 1)
        c.location = scr(FX + ox * z + 0.05 * math.sin(f * 0.7 + k), FZ + 0.05 + c.scale[1] * 0.55, 1.3 - k * 0.02)
        c.keyframe_insert('scale', frame=f); c.keyframe_insert('location', frame=f)
glow(scr, 'fireg', (1.0, 0.45, 0.08), 6, 1.6, [(0, 0.0), (IGN, 0.0), (IGN + 5, 0.4), (BOOM, 1.2), (BOOM + 8, 0.6), (N - 1, 0.55)], 2.0, x=FX, y=FZ + 0.8)
# fagulhas
SPK = [emit_mat(f'spk{i}', c, 6.0) for i, c in enumerate([(1.0, 0.6, 0.1), (1.0, 0.85, 0.35)])]
for i in range(70):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.012, 0.03)); e = bpy.context.active_object; e.data.materials.append(SPK[i % 2])
    t0 = rng.randint(IGN + 3, N - 6); vz = rng.uniform(0.08, 0.18) * (1.8 if t0 >= BOOM else 1); vx = rng.uniform(-0.05, 0.05) * (3 if t0 >= BOOM else 1); ph = rng.uniform(0, 6)
    if i < 25: t0 = BOOM + rng.randint(0, 3); vz = rng.uniform(0.2, 0.35); vx = rng.uniform(-0.15, 0.15)
    life = rng.randint(10, 20)
    for f in range(0, N, 1):
        u = f - t0
        if u < 0 or u > life:
            e.scale = (0, 0, 0); e.location = scr(FX, FZ + 0.6, 1.2)
        else:
            e.scale = (1 - u / life,) * 3; e.location = scr(FX + vx * u + 0.15 * math.sin(u * 0.5 + ph), FZ + 0.6 + vz * u, 1.2)
        e.keyframe_insert('scale', frame=f); e.keyframe_insert('location', frame=f)

# ---------- quadrilha em volta (silhuetas) ----------
DANCE = emit_mat('dance', (0.006, 0.003, 0.008))
def person(name, x, z, depth, h, skirt, ph):
    root = empty(name, (x, z), depth)
    if skirt:
        shape(name + 'b', [(-0.05 * h, 0), (0.05 * h, 0), (0.06 * h, 0.28 * h), (0.32 * h, 0.3 * h), (0.12 * h, 0.62 * h), (0.1 * h, 0.82 * h), (-0.1 * h, 0.82 * h), (-0.12 * h, 0.62 * h), (-0.32 * h, 0.3 * h), (-0.06 * h, 0.28 * h)], DANCE, 0, root)
    else:
        shape(name + 'b', [(-0.12 * h, 0), (-0.04 * h, 0), (0, 0.42 * h), (0.04 * h, 0), (0.12 * h, 0), (0.12 * h, 0.82 * h), (-0.12 * h, 0.82 * h)], DANCE, 0, root)
        shape(name + 'hat', [(-0.24 * h, 0.98 * h), (0.24 * h, 0.98 * h), (0.1 * h, 1.02 * h), (0.0, 1.17 * h), (-0.1 * h, 1.02 * h)], DANCE, -0.01, root)
    shape(name + 'h', circle_pts(0, 0.92 * h, 0.09 * h, 16), DANCE, 0, root)
    arm = empty(name + 'arm', (0, 0.78 * h), -0.005, root)
    shape(name + 'am', [(0, 0.02 * h), (0.32 * h, 0.12 * h), (0.32 * h, 0.08 * h), (0, -0.03 * h)], DANCE, 0, arm)
    return root, arm
dancers = []
for k in range(10):
    a = k / 10 * math.tau; dancers.append((person(f'p{k}', 0, 0, 0, 0.95, k % 2 == 0, a), a))
for (root, arm), a0 in dancers:
    for f in range(0, N, 1):
        sp = 0.06 if f < BOOM else 0.1
        a = a0 + f * sp; x = FX + math.cos(a) * 2.4; dep = 1.4 - math.sin(a) * 0.9
        hop = abs(math.sin(f * 0.55 + a0)) * 0.12
        root.location = scr(x, GROUND + 0.02 + hop, dep)
        sc = (0.0 if f < IGN - 2 else 1.0); root.scale = (sc * (1 if math.cos(a) < 0 else -1), 1, sc)
        arm.rotation_euler = (0, -0.6 + 0.5 * math.sin(f * 0.4 + a0) - (1.0 if f >= BOOM else 0), 0)
        root.keyframe_insert('location', frame=f); root.keyframe_insert('scale', frame=f); arm.keyframe_insert('rotation_euler', frame=f)

# ---------- fogos ----------
def firework(name, x, z, depth, t_launch, t_burst, col, n=56, R=2.6, col2=None, ring=False):
    # rojão subindo
    m_sh = add_mat(name + 'sh', (1.0, 0.85, 0.6), 0.0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.04, segments=8, ring_count=6); sh = bpy.context.active_object; sh.data.materials.append(m_sh)
    for f, zz in [(t_launch, GROUND), (t_burst, z)]:
        sh.location = (x + 0.0, depth, zz); sh.keyframe_insert('location', frame=f)
    for fc in sh.animation_data.action.fcurves:
        for kp in fc.keyframe_points: kp.interpolation = 'QUAD'; kp.easing = 'EASE_OUT'
    keys(strength(m_sh), [(0, 0.0), (t_launch, 0.0), (t_launch + 1, 6.0), (t_burst, 6.0), (t_burst + 1, 0.0)])
    # rastro do rojão
    m_tr = add_mat(name + 'tr', (1.0, 0.7, 0.4), 0.0)
    tr = mesh_obj(name + 'tr', [(-0.012, 0, 0), (0.012, 0, 0), (0, 0, -1.6)], [(0, 1, 2)]); tr.parent = sh; tr.data.materials.append(m_tr)
    keys(strength(m_tr), [(0, 0.0), (t_launch, 0.0), (t_launch + 2, 2.0), (t_burst, 1.5), (t_burst + 1, 0.0)])
    # estouro
    mats = [add_mat(f'{name}p{k}', c, 0.0) for k, c in enumerate([col, col2 or col])]
    life = rng.randint(18, 26)
    for mm in mats:
        keys(strength(mm), [(0, 0.0), (t_burst - 1, 0.0), (t_burst, 9.0), (t_burst + life * 0.5, 5.0), (t_burst + life, 0.0)])
    for i in range(n):
        if ring:
            a = i / n * math.tau; v = Vector((math.cos(a), 0, math.sin(a))) * R
        else:
            u = rng.uniform(-1, 1); a = rng.uniform(0, math.tau); v = Vector((math.sqrt(1 - u * u) * math.cos(a), u * 0.6, math.sqrt(1 - u * u) * math.sin(a))) * R * rng.uniform(0.85, 1.05)
        m = mats[i % 2 if col2 else 0]
        p = mesh_obj(f'{name}s{i}', [(-0.022, 0, 0), (0.022, 0, 0), (0, 0, -0.35)], [(0, 1, 2)]); p.data.materials.append(m)
        for f in range(t_burst - 1, min(N, t_burst + life + 2), 2):
            t = max(0, (f - t_burst) / FPS); dr = (1 - math.exp(-3.2 * t)) / 3.2 * 3.2
            pos = Vector((x, depth, z)) + v * dr * 0.95 + Vector((0, 0, -1.2 * t * t))
            vel = v * math.exp(-3.2 * t) + Vector((0, 0, -2.4 * t))
            p.location = pos; p.rotation_euler = Vector((0, 0, 1)).rotation_difference(-vel.normalized() if vel.length > 1e-4 else Vector((0, 0, 1))).to_euler()
            sc = 0.0 if f < t_burst else (0.6 + 1.4 * min(1, vel.length / R))
            p.scale = (1, 1, sc); p.keyframe_insert('location', frame=f); p.keyframe_insert('rotation_euler', frame=f); p.keyframe_insert('scale', frame=f)
    glow(scr, name + 'g', col, R * 1.6, depth - scr.c.y + 0.1, [(0, 0.0), (t_burst - 1, 0.0), (t_burst, 0.25), (t_burst + 6, 0.06), (t_burst + life, 0.0)], 1.8, x=x, y=z - 0.6)


FWC = [((1.0, 0.75, 0.2), (1.0, 0.35, 0.1)), ((0.3, 0.7, 1.0), (1.0, 1.0, 1.0)), ((1.0, 0.3, 0.5), (1.0, 0.8, 0.3)), ((0.4, 1.0, 0.4), (1.0, 0.85, 0.3)), ((0.85, 0.4, 1.0), (1.0, 0.6, 0.9))]
XF = 1.0 if not PORTRAIT else 0.6
for k, (x, z, d, tl, R) in enumerate([(-4.2, 2.0, 10, LAUNCH, 2.2), (4.0, 2.3, 10, LAUNCH + 2, 2.3), (0.4, 2.9, 11, LAUNCH + 4, 2.8), (-1.9, 1.4, 9, LAUNCH + 6, 1.6), (2.2, 1.3, 9, LAUNCH + 7, 1.6)]):
    tb = BOOM + (k * 2 if k else 0)
    firework(f'fw{k}', x * XF, z, d, tl, tb, FWC[k][0], n=60 if k < 3 else 40, R=R, col2=FWC[k][1], ring=(k == 2))
glow(scr, 'flash', (1.0, 0.75, 0.5), 18, 0, [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 1, 0.15), (BOOM + 6, 0.04), (N - 1, 0.02)], 1.6)
camera_move(cam, [(0, 0.0), (BOOM, 1.0), (N - 1, 1.4)], shake=(BOOM, BOOM + 6, 0.05))
still_or_anim(s, OUT)
