"""
Decreto Imperial (Imperial, épica) — 2,3 s.
Veludo real e poeira dourada; a coroa desce girando e pousa com brilho, o
pergaminho se desenrola revelando o decreto linha a linha e (≈70 %) o selo de
cera vermelha bate com tranco, respingo e onda dourada.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 69; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.85, 0.06, 6.0))
rng = random.Random(41)
cam = camera((0, -12, 0), (0, 0, 0), lens=60 if PORTRAIT else 34, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
CROWN_IN, CROWN_LAND, UNROLL0, UNROLL1, SEAL, BOOM = 0, F(0.24), F(0.2), F(0.55), F(0.62), F(0.7)
TOP, BOT = 1.35, -3.05

sky, sky_em = backdrop(scr, 14, [(0, (0.12, 0.02, 0.09)), (0.55, (0.04, 0.005, 0.035)), (1, (0.01, 0.0, 0.012))], size=44, center=(0, 1))
keys(sky_em.inputs['Strength'], [(0, 1.0), (BOOM - 1, 1.0), (BOOM + 1, 1.8), (N - 1, 1.4)])
# raios de luz do alto
for i in range(9):
    a = math.radians(-90 + (i - 4) * 11 + rng.uniform(-3, 3)); L = 16
    ob = mesh_obj(f'ray{i}', [(0, 0, 0), (math.cos(a - 0.022) * L, 0, math.sin(a - 0.022) * L), (math.cos(a + 0.022) * L, 0, math.sin(a + 0.022) * L)], [(0, 1, 2)])
    ob.location = (0, 8, 7)
    m = add_mat(f'ray{i}', (1.0, 0.8, 0.45), 0.0); ob.data.materials.append(m)
    keys(strength(m), [(0, 0.006), (CROWN_LAND, 0.018), (BOOM, 0.018), (BOOM + 1, 0.06), (N - 1, 0.035)])
starfield(scr, 70, depth=(2, 10), spread=9, colors=((1.0, 0.85, 0.5), (1.0, 0.95, 0.8)), size=(0.008, 0.02), strength_=2.0, seed=6)

# pergaminho
def parch_mat():
    m = bpy.data.materials.new('parch'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
    tc = nt.nodes.new('ShaderNodeTexCoord'); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.0; nz.inputs['Detail'].default_value = 10
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
    el[0].position, el[0].color = 0.3, (0.45, 0.3, 0.14, 1); el[1].position, el[1].color = 0.7, (0.82, 0.68, 0.45, 1)
    nt.links.new(nz.outputs['Fac'], cr.inputs[0])
    # escurece as bordas laterais
    sx = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sx.inputs[0])
    ab = nt.nodes.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; nt.links.new(sx.outputs['X'], ab.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 1.4; mr.inputs['From Max'].default_value = 2.0
    mr.inputs['To Min'].default_value = 1.0; mr.inputs['To Max'].default_value = 0.55; nt.links.new(ab.outputs[0], mr.inputs['Value'])
    mu = nt.nodes.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1.0
    nt.links.new(cr.outputs[0], mu.inputs[6])
    cc = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(mr.outputs[0], cc.inputs[0]); nt.links.new(mr.outputs[0], cc.inputs[1]); nt.links.new(mr.outputs[0], cc.inputs[2])
    nt.links.new(cc.outputs[0], mu.inputs[7])
    nt.links.new(mu.outputs[2], em.inputs['Color']); nt.links.new(em.outputs[0], o.inputs[0])
    return m
PM = parch_mat()
paper = empty('paper', (0, TOP), 0.5)
pp = mesh_obj('pp', [(-2.0, 0, 0), (2.0, 0, 0), (2.0, 0, -1), (-2.0, 0, -1)], [(0, 1, 2, 3)]); pp.parent = paper; pp.data.materials.append(PM)
def ph(f, h): paper.scale = (1, 1, max(0.001, h)); paper.keyframe_insert('scale', frame=f)
ph(0, 0.001); ph(UNROLL0, 0.001); ph(UNROLL0 + 4, 0.5); ph(UNROLL1, TOP - BOT); ph(UNROLL1 + 3, TOP - BOT - 0.12); ph(UNROLL1 + 6, TOP - BOT)
GOLD = toon_mat('gold', (0.95, 0.6, 0.12), 0.5, rim=(1.0, 0.95, 0.65), emit=0.15)
WOOD = toon_mat('wood', (0.35, 0.12, 0.05), 0.5)
def roller(name, z):
    r = empty(name, (0, z), 0.45)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.16, depth=4.3, vertices=32); c = bpy.context.active_object; c.parent = r
    c.rotation_euler = (0, math.pi / 2, 0); c.data.materials.append(PM)
    for sg in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(radius=0.08, depth=0.5, vertices=24); k = bpy.context.active_object; k.parent = r
        k.rotation_euler = (0, math.pi / 2, 0); k.location = (sg * 2.4, 0, 0); k.data.materials.append(WOOD)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.16, segments=24, ring_count=12); b = bpy.context.active_object; b.parent = r
        b.location = (sg * 2.68, 0, 0); b.data.materials.append(GOLD); outline(b, 0.012, (0.1, 0.04, 0.0))
    return r
top_r = roller('rtop', TOP)
bot_r = roller('rbot', TOP)
for f, z in [(0, TOP), (UNROLL0, TOP), (UNROLL0 + 4, TOP - 0.5), (UNROLL1, BOT), (UNROLL1 + 3, BOT + 0.12), (UNROLL1 + 6, BOT)]:
    bot_r.location = (0, 0.45, z); bot_r.keyframe_insert('location', frame=f)
    bot_r.rotation_euler = (-(TOP - z) / 0.16, 0, 0); bot_r.keyframe_insert('rotation_euler', frame=f)
for r in (top_r, bot_r):
    for f in (0, UNROLL0 - 1): r.scale = (0, 0, 0) if f == 0 else (1, 1, 1); r.keyframe_insert('scale', frame=f)
    r.scale = (0, 0, 0); r.keyframe_insert('scale', frame=0); r.scale = (0, 0, 0); r.keyframe_insert('scale', frame=UNROLL0 - 6); r.scale = (1, 1, 1); r.keyframe_insert('scale', frame=UNROLL0)

def tz(z):  # quadro em que o rolo passa pela altura z
    u = (TOP - z) / (TOP - BOT); return UNROLL0 + 4 + u * (UNROLL1 - UNROLL0 - 4)
INKC = (0.08, 0.03, 0.01)
title = text3d(scr, 'DECRETO', '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', 0.42, 0, TOP - 0.55, 0.42, (0.45, 0.06, 0.03), 1.0)
for f, v in [(0, 0.0), (round(tz(TOP - 0.75)) - 1, 0.0), (round(tz(TOP - 0.75)) + 2, 1.0)]:
    title.scale = (v, v, v); title.keyframe_insert('scale', frame=f)
INK = emit_mat('ink', INKC, 1.0)
GLD = add_mat('gl', (1.0, 0.7, 0.25), 1.6)
for side in (-1, 1):
    orn = stroke(f'orn{side}', [(side * (1.05 + 0.07 * i) + side * 0.06 * math.sin(i * 1.3), TOP - 0.55 + 0.05 * math.sin(i)) for i in range(10)], GLD, 0.015, 0.41)
    for f, v in [(0, 0.0), (round(tz(TOP - 0.75)), 0.0), (round(tz(TOP - 0.75)) + 3, 1.0)]:
        orn.scale = (v, v, v); orn.keyframe_insert('scale', frame=f)
z = TOP - 1.05
while z > BOT + 1.2:
    L = rng.uniform(2.4, 3.2); x0 = -L / 2
    pts = []
    for i in range(40):
        u = i / 39; pts.append((x0 + u * L, z + 0.03 * math.sin(u * 47 + z * 9) + 0.015 * math.sin(u * 131)))
    ln = stroke(f'ln{z:.2f}', pts, INK, 0.011, 0.41)
    t = round(tz(z))
    for f, v in [(0, 0.0), (t - 1, 0.0), (t + 3, 1.0)]:
        ln.scale = (v, 1, 1); ln.keyframe_insert('scale', frame=f)
    z -= 0.32
# assinatura
sig = stroke('sig', [(0.4 + 0.1 * i, BOT + 0.55 + 0.12 * math.sin(i * 1.7) + (0.08 if i % 3 == 0 else 0)) for i in range(14)], INK, 0.013, 0.41, smooth=True)
for f, v in [(0, 0.0), (UNROLL1 + 2, 0.0), (UNROLL1 + 8, 1.0)]:
    sig.scale = (v, 1, 1); sig.keyframe_insert('scale', frame=f)

# coroa
crown = empty('crown', (0, 7), 0.0)
bpy.ops.mesh.primitive_cylinder_add(radius=0.62, depth=0.32, vertices=48); band = bpy.context.active_object; band.parent = crown
band.data.materials.append(GOLD); outline(band, 0.015, (0.12, 0.05, 0.0))
for k in range(5):
    a = k / 5 * math.tau
    bpy.ops.mesh.primitive_cone_add(radius1=0.22, radius2=0.0, depth=0.55, vertices=4); c = bpy.context.active_object; c.parent = crown
    c.location = (math.cos(a) * 0.55, math.sin(a) * 0.55, 0.42); c.rotation_euler = (0, 0, a + math.pi / 4); c.data.materials.append(GOLD)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.075, segments=16, ring_count=8); p = bpy.context.active_object; p.parent = crown
    p.location = (math.cos(a) * 0.55, math.sin(a) * 0.55, 0.72); p.data.materials.append(emit_mat(f'pearl{k}', (1, 0.95, 0.85), 1.6))
    bpy.ops.mesh.primitive_ico_sphere_add(radius=0.09, subdivisions=1); j = bpy.context.active_object; j.parent = crown
    j.location = (math.cos(a + 0.63) * 0.63, math.sin(a + 0.63) * 0.63, 0.0)
    j.data.materials.append(emit_mat(f'jw{k}', [(0.9, 0.05, 0.1), (0.1, 0.3, 1.0), (0.1, 0.8, 0.3)][k % 3], 2.5))
bpy.ops.mesh.primitive_torus_add(major_radius=0.62, minor_radius=0.05, major_segments=48, minor_segments=8); t = bpy.context.active_object
t.parent = crown; t.location = (0, 0, -0.16); t.data.materials.append(GOLD)
for f, z, rz, sc in [(0, 6.5, 2.5, 0.9), (CROWN_LAND - 2, TOP + 0.9, 0.35, 1.0), (CROWN_LAND, TOP + 0.72, 0.3, 1.0), (CROWN_LAND + 3, TOP + 0.92, 0.28, 1.0), (CROWN_LAND + 6, TOP + 0.8, 0.26, 1.0), (N - 1, TOP + 0.84, 0.1, 1.0)]:
    crown.location = (0, 0.2, z); crown.rotation_euler = (0.3, 0, rz); crown.scale = (sc * 1.25, sc * 1.25, sc * 1.25)
    for p in ('location', 'rotation_euler', 'scale'): crown.keyframe_insert(p, frame=f)
glow(scr, 'crowng', (1.0, 0.8, 0.4), 2.2, 0.6, [(0, 0.0), (CROWN_LAND - 1, 0.0), (CROWN_LAND, 0.9), (CROWN_LAND + 8, 0.25), (N - 1, 0.25)], 2.2, y=TOP + 0.8)
burst(scr, 18, [(1.0, 0.9, 0.5)], CROWN_LAND, CROWN_LAND + 14, dist=(0.8, 2.2), size=(0.015, 0.03), strength_=6.0, seed=2, origin=(0, 0.1, TOP + 0.7), stretch=2.0)

# selo de cera
seal = empty('seal', (0.0, BOT + 1.15), -1)
WAX = toon_mat('wax', (0.55, 0.02, 0.03), 0.5, rim=(0.95, 0.35, 0.3))
blob = [(math.cos(t) * (0.72 + 0.06 * math.sin(t * 7) + 0.04 * math.sin(t * 13)), math.sin(t) * (0.72 + 0.06 * math.sin(t * 7) + 0.04 * math.sin(t * 13))) for t in [math.tau * i / 64 for i in range(64)]]
splat = shape('splat', blob, emit_mat('waxf', (0.38, 0.01, 0.02)), 0.0, seal)
bpy.ops.mesh.primitive_cylinder_add(radius=0.56, depth=0.14, vertices=48); disk = bpy.context.active_object; disk.parent = seal
disk.rotation_euler = (math.pi / 2, 0, 0); disk.location = (0, -0.07, 0); disk.data.materials.append(WAX)
bv = disk.modifiers.new('bv', 'BEVEL'); bv.width = 0.05; bv.segments = 4
ring = stroke('sring', circle_pts(0, 0, 0.44, 48) + [circle_pts(0, 0, 0.44, 48)[0]], emit_mat('sringm', (0.25, 0.0, 0.01)), 0.02, -0.15, seal)
# emblema: coroa estilizada em relevo
emb = [(-0.26, -0.14), (0.26, -0.14), (0.3, 0.16), (0.15, 0.02), (0.0, 0.24), (-0.15, 0.02), (-0.3, 0.16)]
shape('emb', emb, emit_mat('embm', (0.3, 0.0, 0.01)), -0.16, seal)
stroke('embh', emb + [emb[0]], emit_mat('embhl', (0.9, 0.35, 0.3), 1.2), 0.008, -0.165, seal)
for f, d, sc in [(0, -8, 0.0), (SEAL - 1, -8, 0.0), (SEAL, -7, 2.0), (BOOM - 1, -1.2, 1.25), (BOOM, 0.32, 0.92), (BOOM + 2, 0.32, 1.06), (BOOM + 4, 0.32, 1.0)]:
    seal.location = (0, d, BOT + 1.15); seal.scale = (sc, sc, sc)
    seal.keyframe_insert('location', frame=f); seal.keyframe_insert('scale', frame=f)
for fc in seal.animation_data.action.fcurves:
    for kp in fc.keyframe_points:
        if kp.co[0] == SEAL: kp.interpolation = 'QUAD'; kp.easing = 'EASE_IN'
for f, v in [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 1.15), (BOOM + 2, 1.0)]:
    splat.scale = (v, v, v); splat.keyframe_insert('scale', frame=f)
# gotas de cera
for i in range(12):
    a = rng.uniform(0, math.tau); d = rng.uniform(0.85, 1.25)
    g = shape(f'drop{i}', circle_pts(0, 0, rng.uniform(0.03, 0.07), 12), emit_mat(f'drm{i}', (0.42, 0.01, 0.02)), 0.0, seal, loc=(math.cos(a) * d, math.sin(a) * d))
    for f, v in [(0, 0.0), (BOOM, 0.0), (BOOM + 2, 1.0)]:
        g.scale = (v, v, v); g.keyframe_insert('scale', frame=f)

glow(scr, 'flash', (1.0, 0.78, 0.4), 14, 1.5, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 0.7), (BOOM + 4, 0.18), (N - 1, 0.06)], 1.7, y=BOT + 1.15)
shockwave(scr, (1.0, 0.78, 0.35), BOOM, BOOM + 12, 0.6, 9, 3.0, 0.03, 0.2, y=BOT + 1.15)
shockwave(scr, (1.0, 0.95, 0.75), BOOM + 2, BOOM + 15, 0.5, 7, 1.6, 0.018, 0.2, y=BOT + 1.15)
burst(scr, 50, [(1.0, 0.85, 0.45), (1.0, 0.55, 0.25)], BOOM, N - 1, dist=(2.5, 7), size=(0.015, 0.035), strength_=6.0, seed=8, origin=scr(0, BOT + 1.15, 0.1), stretch=2.5, gravity=1.5)

camera_move(cam, [(0, 0.0), (CROWN_LAND, 0.5), (BOOM, 1.4), (N - 1, 1.9)], shake=(BOOM, BOOM + 9, 0.13))
still_or_anim(s, OUT)
