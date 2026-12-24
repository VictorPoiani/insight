"""
Virada de Ano (Datas, lendária) — 2,7 s.
Skyline à beira-mar à noite, janelas acesas refletidas na água; contagem
3 · 2 · 1 em dourado, cada número com um rojão; e (≈70 %) o céu explode em
fogos de várias cores, com chuva dourada e reflexos tremulando.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 81; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.75, 0.07, 6.5))
rng = random.Random(2027)
cam = camera((0, -14, 0.6), (0, 0, 0.6), lens=34 if PORTRAIT else 38, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.6))
C3, C2, C1, BOOM = F(0.08), F(0.29), F(0.5), F(0.7)
WATER = -2.4

sky, sky_em = backdrop(scr, 18, [(0, (0.05, 0.05, 0.16)), (0.5, (0.012, 0.012, 0.05)), (1, (0.0, 0.0, 0.015))], size=50, center=(0, -2))
keys(sky_em.inputs['Strength'], [(0, 1.0), (BOOM - 1, 1.0), (BOOM + 1, 1.8), (N - 1, 1.3)])
starfield(scr, 120, depth=(12, 17), spread=14, size=(0.006, 0.016), strength_=1.6, seed=7)
# skyline
BLD = emit_mat('bld', (0.006, 0.006, 0.018)); BLD2 = emit_mat('bld2', (0.015, 0.014, 0.04))
WINS = [add_mat(f'wn{i}', c, 1.8) for i, c in enumerate([(1.0, 0.8, 0.4), (1.0, 0.9, 0.65), (0.6, 0.8, 1.0)])]
def skyline(depth, mat, seed, hmin, hmax, wins):
    r = random.Random(seed); x = -16
    while x < 16:
        w = r.uniform(0.6, 1.6); h = r.uniform(hmin, hmax)
        shape(f'b{seed}_{x:.1f}', [(x, WATER), (x + w, WATER), (x + w, WATER + h), (x, WATER + h)], mat, depth)
        if r.random() < 0.25: shape(f'bt{seed}_{x:.1f}', [(x + w * 0.4, WATER + h), (x + w * 0.6, WATER + h), (x + w * 0.5, WATER + h + r.uniform(0.4, 1.2))], mat, depth)
        if wins:
            for wx in range(int(w / 0.22)):
                for wz in range(int(h / 0.3)):
                    if r.random() < 0.3:
                        xx = x + 0.1 + wx * 0.22; zz = WATER + 0.2 + wz * 0.3
                        shape(f'w{seed}_{x:.1f}_{wx}_{wz}', [(xx, zz), (xx + 0.09, zz), (xx + 0.09, zz + 0.13), (xx, zz + 0.13)], r.choice(WINS), depth - 0.01)
        x += w + r.uniform(0.02, 0.2)
skyline(10, BLD2, 1, 1.0, 2.6, False)
skyline(7, BLD, 2, 0.6, 2.2, True)
# água com reflexos tremulando
shape('water', [(-30, WATER), (30, WATER), (30, -20), (-30, -20)], emit_mat('water', (0.004, 0.006, 0.02)), 6.5)
REF = [add_mat(f'rf{i}', c, 0.0) for i, c in enumerate([(1.0, 0.75, 0.35), (1.0, 0.3, 0.6), (0.3, 0.8, 1.0), (0.4, 1.0, 0.5)])]
for i, m in enumerate(REF):
    keys(strength(m), [(0, 0.35 if i == 0 else 0.0), (BOOM - 1, 0.35 if i == 0 else 0.0), (BOOM + 2, 1.6), (N - 1, 1.0)])
for i in range(140):
    x = rng.uniform(-12, 12); z = WATER - rng.uniform(0.1, 3.5); w = rng.uniform(0.15, 0.7) * (1 + (WATER - z) * 0.3)
    ob = shape(f'rw{i}', [(-w, 0), (w, 0), (w, 0.03), (-w, 0.03)], REF[i % 4], 6.4, None, loc=(x, z))
    ph = rng.uniform(0, 6)
    for f in range(0, N, 4):
        ob.location = (x + 0.15 * math.sin(f * 0.3 + ph), 6.4, z); ob.keyframe_insert('location', frame=f)

# fogos
COL = [(1.0, 0.75, 0.25), (1.0, 0.25, 0.45), (0.35, 0.75, 1.0), (0.45, 1.0, 0.45), (0.8, 0.45, 1.0), (1.0, 1.0, 1.0)]
def firework(name, x, z, depth, t_launch, t_burst, col, n=56, R=2.6, col2=None, ring=False):
    # rojão subindo
    m_sh = add_mat(name + 'sh', (1.0, 0.85, 0.6), 0.0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.04, segments=8, ring_count=6); sh = bpy.context.active_object; sh.data.materials.append(m_sh)
    for f, zz in [(t_launch, WATER), (t_burst, z)]:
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
    glow(scr, name + 'g', col, R * 1.6, depth - scr.c.y + 0.1, [(0, 0.0), (t_burst - 1, 0.0), (t_burst, 0.6), (t_burst + 6, 0.12), (t_burst + life, 0.0)], 1.8, x=x, y=z - 0.6)

# contagem
NUMF = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
for k, (txt, t0) in enumerate([('3', C3), ('2', C2), ('1', C1)]):
    cu = bpy.data.curves.new('n' + txt, 'FONT'); cu.body = txt; cu.font = bpy.data.fonts.load(NUMF); cu.size = 3.2
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.extrude = 0.06; cu.bevel_depth = 0.02
    ob = link(bpy.data.objects.new('n' + txt, cu)); ob.rotation_euler = (math.pi / 2, 0, 0)
    m = add_mat('nm' + txt, (1.0, 0.78, 0.3), 0.0); cu.materials.append(m)
    t1 = t0 + 15
    keys(strength(m), [(0, 0.0), (t0, 0.0), (t0 + 2, 4.0), (t0 + 6, 2.2), (t1 - 3, 2.0), (t1, 0.0)])
    for f, sc, d in [(0, 0.0, 1.0), (t0, 1.8, 1.0), (t0 + 3, 0.92, 1.0), (t0 + 5, 1.0, 1.0), (t1 - 3, 1.06, 1.0), (t1, 1.4, -2.0)]:
        ob.scale = (sc, sc, sc); ob.location = (0, d, 1.4); ob.keyframe_insert('scale', frame=f); ob.keyframe_insert('location', frame=f)
    glow(scr, 'ng' + txt, (1.0, 0.7, 0.25), 3.0, 1.2, [(0, 0.0), (t0, 0.0), (t0 + 2, 0.6), (t0 + 8, 0.2), (t1, 0.0)], 2.0, y=0.8)
    shockwave(scr, (1.0, 0.8, 0.4), t0, t0 + 10, 0.8, 4.0, 0.8, 0.012, 1.0, y=0.8)
    firework(f'fc{k}', [-5.5, 5.5, -3.5][k], 3.6, 11, t0 - 6, t0 + 4, COL[k + 1], n=36, R=1.6)

# o grande estouro
plan = [(-4.5, 3.4, 9, 0), (4.8, 3.8, 9.5, 1), (0, 4.2, 8, 0), (-7.5, 2.4, 11, 3), (7.5, 2.6, 11, 2), (-2.2, 2.0, 10, 4), (2.6, 2.4, 10.5, 5),
        (-5.8, 4.6, 12, 2), (6.0, 1.6, 12, 4)]
for k, (x, z, d, ci) in enumerate(plan):
    tb = BOOM + (0 if k < 3 else rng.randint(2, 10))
    firework(f'fb{k}', x, z, d, tb - 8, tb, COL[ci], n=70 if k < 3 else 50, R=3.4 if k < 3 else 2.4, col2=COL[(ci + 2) % 6] if k % 2 else None, ring=(k == 5))
# chuva dourada (salgueiro) que cai devagar
for i in range(60):
    m = add_mat(f'wil{i}', (1.0, 0.7, 0.3), 0.0); a = rng.uniform(0, math.tau); r = rng.uniform(0.5, 2.5)
    p = mesh_obj(f'wil{i}', [(-0.015, 0, 0), (0.015, 0, 0), (0, 0, 0.5)], [(0, 1, 2)]); p.data.materials.append(m)
    x0 = math.cos(a) * r; z0 = 4.2 + math.sin(a) * r * 0.6
    for f, pos in [(BOOM + 6, (x0, 7.8, z0)), (N - 1, (x0 * 1.3, 7.8, z0 - rng.uniform(2.5, 4.5)))]:
        p.location = pos; p.keyframe_insert('location', frame=f)
    keys(strength(m), [(0, 0.0), (BOOM + 5, 0.0), (BOOM + 7, 3.0), (N - 1, 0.0)])
glow(scr, 'flash', (1.0, 0.8, 0.6), 18, 6, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 0.3), (BOOM + 5, 0.08), (N - 1, 0.04)], 1.8, y=3)

camera_move(cam, [(0, 0.0), (C1, 1.4), (BOOM, 1.0), (N - 1, 0.0)], shake=(BOOM, BOOM + 8, 0.08))
# no estouro a câmera inclina para o céu
for f, rx in [(0, 0.0), (BOOM - 2, 0.0), (N - 1, 0.12)]:
    cam.rotation_euler.x = math.atan2(14, 0) * 0 + cam.rotation_euler.x if False else cam.rotation_euler.x
still_or_anim(s, OUT)
