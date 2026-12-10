"""
Chuva de Estrelas (Celestial, rara) — 2,1 s.
Céu noturno com via láctea; cometas riscam em diagonal deixando caudas que
somem; a estrela cadente principal desacelera no centro e (≈70 %) floresce:
estrela de cinco pontas, pétalas de luz, cintilas de quatro pontas e anéis.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 63; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.75, 0.07, 6.5))
rng = random.Random(64)
cam = camera((0, -12, 0), (0, 0, 0), lens=34 if PORTRAIT else 38, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
MAIN0, SLOW, BOOM = F(0.3), F(0.62), F(0.7)

sky, sky_em = backdrop(scr, 16, [(0, (0.05, 0.04, 0.16)), (0.5, (0.015, 0.012, 0.06)), (1, (0.002, 0.003, 0.02))], size=46, center=(0, -2))
keys(sky_em.inputs['Strength'], [(0, 1.0), (BOOM - 1, 1.0), (BOOM + 1, 2.0), (N - 1, 1.5)])
starfield(scr, 260, depth=(6, 14), spread=13, size=(0.006, 0.02), strength_=2.2, seed=3, twinkle=True)
# via láctea
mw, mg = billboard_mat('milky', (0.55, 0.45, 1.0), noise=dict(scale=3.5, detail=12, lo=0.45, hi=0.75), strength_=0.35)
mwc = card(scr, 'milky', mw, 0.5, 1.0, 13, 11, 3.2); mwc.rotation_euler.rotate_axis('Z', math.radians(-24))
mw2, mg2 = billboard_mat('milky2', (1.0, 0.6, 0.8), noise=dict(scale=6, detail=10, lo=0.5, hi=0.8, offset=(3, 1, 0)), strength_=0.2)
c2 = card(scr, 'milky2', mw2, 0.0, 0.6, 12.5, 9, 2.2); c2.rotation_euler.rotate_axis('Z', math.radians(-24))
# horizonte: silhueta de morros
for k, (yb, col, seed) in enumerate([(-4.2, (0.012, 0.01, 0.04), 1), (-4.8, (0.003, 0.002, 0.012), 2)]):
    r = random.Random(seed); pts = [(-14, -12)]
    for i in range(29): pts.append((-14 + i, yb + 0.5 * math.sin(i * 0.45 + seed) + r.uniform(-0.15, 0.15)))
    pts.append((14, -12))
    shape(f'hill{k}', pts, emit_mat(f'hill{k}', col), 8 - k * 3)

def tail_mat(name, color, st):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    ad = nt.nodes.new('ShaderNodeAddShader'); tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['UV'], sx.inputs[0])
    iv = nt.nodes.new('ShaderNodeMath'); iv.operation = 'SUBTRACT'; iv.inputs[0].default_value = 1.0; nt.links.new(sx.outputs['X'], iv.inputs[1])
    pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.2; nt.links.new(iv.outputs[0], pw.inputs[0])
    g = nt.nodes.new('ShaderNodeMath'); g.operation = 'MULTIPLY'; g.name = 'gain'; g.inputs[1].default_value = st; nt.links.new(pw.outputs[0], g.inputs[0])
    em.inputs['Color'].default_value = (*color, 1); nt.links.new(g.outputs[0], em.inputs['Strength'])
    nt.links.new(em.outputs[0], ad.inputs[0]); nt.links.new(tr.outputs[0], ad.inputs[1]); nt.links.new(ad.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'
    return m, g

def comet(name, p0, p1, t0, t1, color, L=3.0, w=0.06, st=4.0, ease_out=False):
    root = empty(name, (0, 0), 0)
    tail = mesh_obj(name + 't', [(0, 0, w), (0, 0, -w), (-L, 0, 0)], [(0, 1, 2)]); tail.parent = root
    uv = tail.data.uv_layers.new()
    for i, l in enumerate(uv.data): l.uv = [(0, 1), (0, 0), (1, 0.5)][i]
    tm, g = tail_mat(name + 'm', color, st); tail.data.materials.append(tm)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=w * 0.9, segments=12, ring_count=8); hd = bpy.context.active_object; hd.parent = root
    hd.data.materials.append(emit_mat(name + 'h', (1, 1, 1), 8.0))
    d = Vector(p1) - Vector(p0); ang = math.atan2(d.z, d.x)
    root.rotation_euler = (0, -ang, 0)
    for f, p in [(t0, p0), (t1, p1)]:
        root.location = p; root.keyframe_insert('location', frame=f)
    if not ease_out:
        for fc in root.animation_data.action.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
    keys(g.inputs[1], [(0, 0.0), (t0, 0.0), (t0 + 2, st), (t1 - 3, st), (t1, 0.0)])
    root.scale = (0, 0, 0); root.keyframe_insert('scale', frame=0); root.keyframe_insert('scale', frame=t0 - 1)
    root.scale = (1, 1, 1); root.keyframe_insert('scale', frame=t0); root.keyframe_insert('scale', frame=t1)
    root.scale = (0, 0, 0); root.keyframe_insert('scale', frame=t1 + 1)
    return root

COLS = [(0.6, 0.8, 1.0), (1.0, 0.75, 0.5), (1.0, 0.6, 0.9), (0.6, 1.0, 0.9)]
for i in range(14):
    t0 = rng.randint(0, BOOM - 6); dur = rng.randint(8, 14)
    y0 = rng.uniform(-1, 5); x0 = rng.uniform(-2, 10); dep = rng.uniform(2, 9)
    p0 = (x0, dep, y0); p1 = (x0 - rng.uniform(7, 11), dep, y0 - rng.uniform(3, 5))
    comet(f'cm{i}', p0, p1, t0, t0 + dur, COLS[i % 4], L=rng.uniform(1.8, 3.2), w=rng.uniform(0.025, 0.05), st=rng.uniform(2.5, 4.5))
# estrela cadente principal: entra pelo alto à direita e freia no centro
main = comet('main', (9, 0, 6), (0, 0, 0.3), MAIN0, SLOW, (1.0, 0.85, 0.5), L=5.0, w=0.1, st=6.0, ease_out=True)
for fc in main.animation_data.action.fcurves:
    for kp in fc.keyframe_points:
        if kp.co[0] == MAIN0: kp.interpolation = 'BEZIER'
for f, sc in [(SLOW - 3, 1.0), (SLOW, 1.0)]:
    main.scale = (sc, sc, sc); main.keyframe_insert('scale', frame=f)
glow(scr, 'mainhalo', (1.0, 0.85, 0.5), 1.5, -0.1, [(0, 0.0), (SLOW - 4, 0.0), (SLOW, 0.7), (BOOM - 1, 0.9), (BOOM + 3, 0.0)], 2.4, y=0.3)
# pré-brilho pulsando antes de florescer
for f in range(SLOW, BOOM):
    pass

# florescer
bloom_root = empty('bloom', (0, 0.3), -0.2)
def star_pts(R, r, n=5, rot=math.pi / 2):
    return [((R if i % 2 == 0 else r) * math.cos(rot + i * math.pi / n), (R if i % 2 == 0 else r) * math.sin(rot + i * math.pi / n)) for i in range(2 * n)]
SG = add_mat('starg', (1.0, 0.8, 0.35), 0.0); SW = add_mat('starw', (1.0, 0.97, 0.9), 0.0)
keys(strength(SG), [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 3.0), (BOOM + 8, 1.6), (N - 1, 0.8)])
keys(strength(SW), [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 4.0), (BOOM + 8, 2.0), (N - 1, 1.0)])
st1 = shape('star', star_pts(1.3, 0.55), SG, 0, bloom_root)
st2 = shape('starin', star_pts(0.7, 0.3), SW, -0.01, bloom_root)
for ob, rots in [(st1, (0.0, 0.6)), (st2, (0.0, -0.5))]:
    for f, sc, r in [(0, 0, rots[0]), (BOOM - 1, 0, rots[0]), (BOOM + 3, 1.3, rots[0] + 0.2), (BOOM + 7, 0.95, rots[1] * 0.6), (N - 1, 1.1, rots[1])]:
        ob.scale = (sc, sc, sc); ob.rotation_euler = (math.pi / 2, r, 0)
        ob.keyframe_insert('scale', frame=f); ob.keyframe_insert('rotation_euler', frame=f)
# pétalas de luz
for i in range(12):
    a = i / 12 * math.tau + math.pi / 12; L = 2.7 if i % 2 else 1.9
    pts = [(0, 0)] + [(math.cos(a + (u - 0.5) * 0.15) * L * (0.55 + 0.45 * math.sin(math.pi * u)), math.sin(a + (u - 0.5) * 0.15) * L * (0.55 + 0.45 * math.sin(math.pi * u))) for u in [j / 10 for j in range(11)]]
    col = [(1.0, 0.55, 0.85), (0.55, 0.85, 1.0), (1.0, 0.8, 0.4)][i % 3]
    m = add_mat(f'pt{i}', col, 0.0)
    keys(strength(m), [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 1, 0.7), (BOOM + 10, 0.32), (N - 1, 0.14)])
    p = shape(f'pt{i}', pts, m, 0.05, bloom_root)
    for f, sc in [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 4, 1.1), (N - 1, 1.5)]:
        p.scale = (sc, sc, sc); p.keyframe_insert('scale', frame=f)
for f, r in [(BOOM, 0.0), (N - 1, 0.35)]:
    bloom_root.rotation_euler = (0, -r, 0); bloom_root.keyframe_insert('rotation_euler', frame=f)
# cintilas de quatro pontas
for i in range(34):
    a = rng.uniform(0, math.tau); d = rng.uniform(2, 8); sz = rng.uniform(0.08, 0.22)
    col = COLS[i % 4]; m = add_mat(f'sp{i}', col, 0.0)
    sp = shape(f'sp{i}', star_pts(sz, sz * 0.22, 4, 0), m, -0.3, None, loc=(0, 0.3))
    t = BOOM + rng.randint(0, 4)
    keys(strength(m), [(0, 0.0), (t - 1, 0.0), (t, 6.0), (t + 8, 3.0), (N - 1, 0.0)])
    for f, pos, sc in [(0, (0, -0.3, 0.3), 0), (t - 1, (0, -0.3, 0.3), 0), (t, (0, -0.3, 0.3), 0.6), (N - 1, (math.cos(a) * d, -0.3, 0.3 + math.sin(a) * d * 0.7), 1.0)]:
        sp.location = pos; sp.scale = (sc, sc, sc); sp.keyframe_insert('location', frame=f); sp.keyframe_insert('scale', frame=f)
    for fc in sp.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            if kp.co[0] == t: kp.interpolation = 'QUAD'; kp.easing = 'EASE_OUT'

glow(scr, 'flash', (0.9, 0.75, 1.0), 15, 1.5, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 0.4), (BOOM + 4, 0.12), (N - 1, 0.05)], 1.9, y=0.3)
shockwave(scr, (1.0, 0.8, 0.45), BOOM, BOOM + 12, 0.4, 10, 2.0, 0.022, 0.1, y=0.3)
shockwave(scr, (0.7, 0.6, 1.0), BOOM + 2, BOOM + 16, 0.3, 8, 2.0, 0.02, 0.2, y=0.3)
camera_move(cam, [(0, 0.0), (SLOW, 1.4), (BOOM, 1.8), (N - 1, 2.4)], shake=(BOOM, BOOM + 7, 0.08))
still_or_anim(s, OUT)
