"""
Presente Aberto (Natal, épica) — 2,1 s.
Sala de festa desfocada (bokeh), o presente cai com squash & stretch, quica,
treme cada vez mais, a tampa voa girando, um feixe dourado sai da caixa e
(≈70 %) estoura em confete, serpentinas e estrelas.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 63; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.8, 0.07, 6.0))
rng = random.Random(5)
cam = camera((0, -11, 2.0), (0, 0, 0.5), lens=38 if PORTRAIT else 42, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.5))
LAND, SHAKE0, POP, BOOM = F(0.16), F(0.3), F(0.62), F(0.7)

sky, sky_em = backdrop(scr, 14, [(0, (0.07, 0.012, 0.02)), (0.55, (0.025, 0.004, 0.01)), (1, (0.006, 0.002, 0.005))], size=44, center=(0, 0.5))
keys(sky_em.inputs['Strength'], [(0, 1.0), (POP, 1.1), (BOOM + 1, 2.2), (N - 1, 1.6)])
# bokeh de luzinhas de Natal
for i in range(26):
    col = rng.choice([(1.0, 0.75, 0.3), (1.0, 0.3, 0.25), (0.4, 1.0, 0.5), (1.0, 0.9, 0.6)])
    x, y = rng.uniform(-9, 9), rng.uniform(-3, 6)
    st = rng.uniform(0.05, 0.14); ph = rng.uniform(0, 6)
    glow(scr, f'bk{i}', col, rng.uniform(0.35, 0.8), rng.uniform(8, 12),
         [(f, st * (0.7 + 0.3 * math.sin(f * 0.3 + ph))) for f in range(0, N, 6)], 0.6, x=x, y=y)
# chão / sombra
sh = mesh_obj('shadow', [(math.cos(t) * 1.6, math.sin(t) * 0.9, -0.99) for t in [math.tau * i / 40 for i in range(40)]], [tuple(range(40))])
shm = emit_mat('shadowm', (0, 0, 0), 1.0, alpha=0.5); sh.data.materials.append(shm)

RED = toon_mat('red', (0.55, 0.02, 0.04), 0.5, rim=(0.9, 0.3, 0.3))
GOLD = toon_mat('gold', (0.95, 0.62, 0.12), 0.55, rim=(1.0, 0.95, 0.6), emit=0.2)
box = bpy.data.objects.new('box', None); link(box)
def cube(name, size, loc, mat, parent):
    bpy.ops.mesh.primitive_cube_add(size=1); ob = bpy.context.active_object; ob.name = name
    ob.scale = size; ob.location = loc; ob.data.materials.append(mat); ob.parent = parent
    bv = ob.modifiers.new('bv', 'BEVEL'); bv.width = 0.04; bv.segments = 3
    outline(ob, 0.025, (0.08, 0.0, 0.01))
    return ob
body = cube('body', (1.9, 1.9, 1.6), (0, 0, -0.2), RED, box)
cube('rb1', (0.36, 1.94, 1.62), (0, 0, -0.2), GOLD, box)
cube('rb2', (1.94, 0.36, 1.62), (0, 0, -0.2), GOLD, box)
lid = bpy.data.objects.new('lid', None); link(lid); lid.parent = box; lid.location = (0, 0, 0.6)
cube('lidb', (2.1, 2.1, 0.42), (0, 0, 0.0), RED, lid)
cube('lr1', (0.38, 2.14, 0.44), (0, 0, 0.0), GOLD, lid)
cube('lr2', (2.14, 0.38, 0.44), (0, 0, 0.0), GOLD, lid)
for sg in (-1, 1):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.42, minor_radius=0.12, major_segments=32, minor_segments=12)
    lp = bpy.context.active_object; lp.parent = lid; lp.location = (sg * 0.42, 0, 0.42); lp.rotation_euler = (math.pi / 2, sg * 0.35, 0)
    lp.scale = (1, 0.75, 1); lp.data.materials.append(GOLD); outline(lp, 0.02, (0.1, 0.04, 0.0))
    bpy.ops.mesh.primitive_cylinder_add(radius=0.1, depth=0.9); tl = bpy.context.active_object; tl.parent = lid
    tl.location = (sg * 0.35, -0.3, 0.1); tl.rotation_euler = (0.9, sg * 0.5, 0); tl.scale = (1, 0.4, 1); tl.data.materials.append(GOLD)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.17, segments=20, ring_count=12); kn = bpy.context.active_object; kn.parent = lid
kn.location = (0, -0.02, 0.36); kn.data.materials.append(GOLD); outline(kn, 0.02, (0.1, 0.04, 0.0))

# queda com squash & stretch e quique
def bk(f, z, sx, sz, rx=0.0, ry=0.0, rz=0.0):
    box.location = (0, 0, z); box.scale = (sx, sx, sz); box.rotation_euler = (rx, ry, rz + 0.55)
    for p in ('location', 'scale', 'rotation_euler'): box.keyframe_insert(p, frame=f)
bk(0, 7.5, 0.9, 1.15, 0, 0, -0.4); bk(LAND - 1, 0.25, 0.88, 1.18, 0, 0, -0.1); bk(LAND, 0.0, 1.22, 0.72, 0, 0, 0.0)
bk(LAND + 3, 0.6, 0.95, 1.08, 0, 0, 0.05); bk(LAND + 6, 0.0, 1.1, 0.88); bk(LAND + 8, 0.0, 1.0, 1.0); bk(SHAKE0, 0.0, 1.0, 1.0)
# tremor crescente
for f in range(SHAKE0 + 1, POP - 1):
    u = (f - SHAKE0) / (POP - SHAKE0); a = 0.04 + 0.16 * u * u
    bk(f, abs(math.sin(f * 1.9)) * 0.25 * u, 1.0 + 0.05 * u * math.sin(f * 2.3), 1.0 - 0.05 * u * math.sin(f * 2.3),
       rng.uniform(-a, a), rng.uniform(-a, a), rng.uniform(-a, a) * 0.6)
bk(POP - 1, 0.0, 1.12, 0.84); bk(POP + 1, 0.1, 0.94, 1.1); bk(POP + 5, 0.0, 1.0, 1.0)
anim_scale(sh, [(0, (0.3, 0.3, 1)), (LAND, (1.15, 1.15, 1)), (LAND + 3, (0.9, 0.9, 1)), (LAND + 6, (1, 1, 1))])
# tampa salta no tremor e voa no POP
for f in range(SHAKE0 + 4, POP - 1, 4):
    lid.location = (0, 0, 0.6); lid.keyframe_insert('location', frame=f)
    lid.location = (0, 0, 0.6 + 0.12 * (f - SHAKE0) / (POP - SHAKE0)); lid.keyframe_insert('location', frame=f + 2)
lid.location = (0, 0, 0.6); lid.rotation_euler = (0, 0, 0); lid.keyframe_insert('location', frame=POP - 1); lid.keyframe_insert('rotation_euler', frame=POP - 1)
lid.location = (1.2, -1.5, 5.5); lid.rotation_euler = (1.6, 2.6, 0.8); lid.keyframe_insert('location', frame=POP + 8); lid.keyframe_insert('rotation_euler', frame=POP + 8)
lid.location = (3.5, -4.0, 11.0); lid.rotation_euler = (3.0, 5.0, 1.6); lid.keyframe_insert('location', frame=N - 1); lid.keyframe_insert('rotation_euler', frame=N - 1)
for fc in lid.animation_data.action.fcurves:
    for kp in fc.keyframe_points:
        if kp.co[0] == POP - 1: kp.interpolation = 'QUAD'; kp.easing = 'EASE_OUT'

# feixe de luz saindo da caixa
beam = mesh_obj('beam', [(-0.85, -0.85, 0.6), (0.85, -0.85, 0.6), (0.85, 0.85, 0.6), (-0.85, 0.85, 0.6),
                         (-3, -3, 9), (3, -3, 9), (3, 3, 9), (-3, 3, 9)],
                [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
bm = add_mat('beam', (1.0, 0.8, 0.4), 0.0); beam.data.materials.append(bm)
keys(strength(bm), [(0, 0.0), (POP - 1, 0.0), (POP + 1, 0.35), (BOOM, 0.5), (BOOM + 6, 0.12), (N - 1, 0.0)])
glow(scr, 'inner', (1.0, 0.85, 0.45), 2.5, 0.0, [(0, 0.0), (POP - 1, 0.0), (POP + 1, 0.7), (BOOM, 1.1), (BOOM + 5, 0.3), (N - 1, 0.12)], 2.2, y=0.9)
glow(scr, 'flash', (1.0, 0.8, 0.5), 15, 2, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 0.45), (BOOM + 4, 0.12), (N - 1, 0.05)], 1.8, y=1)
shockwave(scr, (1.0, 0.8, 0.35), BOOM, BOOM + 12, 0.5, 11, 3.0, 0.035, 0.5, y=1.0)

# confete: retângulos coloridos que giram e caem
COLS = [(1.0, 0.2, 0.25), (1.0, 0.8, 0.15), (0.2, 0.75, 1.0), (0.3, 0.95, 0.4), (1.0, 0.45, 0.85), (1.0, 1.0, 1.0)]
cm = [emit_mat(f'cf{i}', c, 1.4) for i, c in enumerate(COLS)]
for i in range(170):
    bpy.ops.mesh.primitive_plane_add(size=1); c = bpy.context.active_object; c.data.materials.append(cm[i % len(cm)])
    c.scale = (rng.uniform(0.08, 0.14), rng.uniform(0.04, 0.07), 1)
    a = rng.uniform(math.radians(-30), math.radians(210)); el = rng.uniform(0.2, 1.0)
    v = Vector((math.cos(a) * 1.1, rng.uniform(-1.5, 0.3), math.sin(a) * 0.8 + 0.7)).normalized() * rng.uniform(6, 13)
    t0 = BOOM - 1 + rng.randint(0, 2); spin = Vector((rng.uniform(-14, 14), rng.uniform(-14, 14), rng.uniform(-8, 8)))
    for f in range(0, N, 2):
        if f < t0:
            c.location = (0, 0, 0.9); c.scale = (0, 0, 0) if True else c.scale
        else:
            t = (f - t0) / FPS; drag = (1 - math.exp(-2.2 * t)) / 2.2
            p = Vector((0, 0, 0.9)) + v * drag + Vector((math.sin(t * 6 + i) * 0.3, 0, -3.5 * t * t))
            c.location = p; c.rotation_euler = spin * t
            c.scale = (0.17 + 0.05 * (i % 3), 0.08 + 0.03 * (i % 2), 1)
        c.keyframe_insert('location', frame=f); c.keyframe_insert('scale', frame=f); c.keyframe_insert('rotation_euler', frame=f)
# serpentinas
for i in range(10):
    a = rng.uniform(math.radians(20), math.radians(160)); L = rng.uniform(4, 7)
    pts = [Vector((math.cos(a) * L * u + 0.25 * math.sin(u * 14), -0.3, 0.9 + math.sin(a) * L * u - 1.5 * u * u + 0.25 * math.cos(u * 14))) for u in [j / 30 for j in range(31)]]
    cu = bpy.data.curves.new('srp', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.035; cu.bevel_resolution = 2
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.order_u = 3
    for pt, p in zip(sp.points, pts): pt.co = (*p, 1)
    ob = link(bpy.data.objects.new('srp', cu)); cu.materials.append(cm[i % 5])
    cu.bevel_factor_end = 0.0; cu.keyframe_insert('bevel_factor_end', frame=BOOM - 1)
    cu.bevel_factor_end = 1.0; cu.keyframe_insert('bevel_factor_end', frame=BOOM + 9)
    cu.bevel_factor_start = 0.0; cu.keyframe_insert('bevel_factor_start', frame=BOOM + 6)
    cu.bevel_factor_start = 0.7; cu.keyframe_insert('bevel_factor_start', frame=N - 1)
burst(scr, 40, [(1.0, 0.9, 0.5), (1, 1, 1)], BOOM, N - 1, dist=(3, 9), size=(0.03, 0.06), strength_=6.0, seed=12, origin=(0, 0, 0.9), stretch=2.0, gravity=2.0)

camera_move(cam, [(0, 0.0), (LAND, 0.4), (POP, 1.4), (BOOM, 1.0), (N - 1, 0.3)], shake=(LAND, LAND + 5, 0.08))
# segundo tranco no estouro
for f in range(BOOM, BOOM + 8):
    pass
still_or_anim(s, OUT)
