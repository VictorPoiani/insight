"""
Cristais de Éter em Levitação (Celestial / sci-fantasy, épica) — 4,0 s (120 quadros).
Dez cristais hexagonais de vidro surgem em arco ao redor da foto, flutuam enquanto duas
luzes coloridas orbitam e refratam neles; sete se desfazem e três pequenos ficam pairando.

 1–28  Emergência: cada cristal nasce 2 quadros depois do anterior, com passada (1,08 → 1,0).
28–75  Levitação: flutuam em Z e giram de leve; luzes ciano e magenta orbitam o arco.
75–120 Estabilização: os 7 maiores encolhem a zero; 3 pequenos ficam no alto à direita.
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 120
s = reset(OUT, W, H, FPS, N, bloom=(0.85, 0.1, 6.0))
e = s.eevee; e.use_ssr = True; e.use_ssr_refraction = True; e.ssr_thickness = 0.4; e.use_gtao = True
rng = random.Random(2077)
cam = camera((0, -12, 0), (0, 0, 0), lens=48 if PORTRAIT else 46, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
U = 1.55
R = 0.85 * U

SKY, ORCH = (0.04, 0.509, 0.939), (0.807, 0.191, 0.947)     # #38BDF8, #E879F9 (linear)

backdrop(scr, 10, [(0, (0.03, 0.035, 0.1)), (0.45, (0.01, 0.01, 0.04)), (1, (0.0, 0.0, 0.006))], size=15,
         keys_=[(0, 0.6), (28, 1.0), (75, 1.0), (N - 1, 0.85)])
starfield(scr, 120, depth=(6, 9.5), spread=13, colors=((0.7, 0.85, 1.0), (1.0, 0.8, 1.0), (1, 1, 1)), size=(0.006, 0.015), strength_=1.6, seed=21)
# faixas coloridas atrás para o vidro ter o que refratar
for i, (c, x, y) in enumerate([(SKY, -2.2, 0.8), (ORCH, 2.4, -0.4), (SKY, 0.6, 2.2)]):
    glow(scr, f'neb{i}', c, 4.2, 5.0, [(0, 0.0), (20, 0.35), (N - 1, 0.3)], 2.0, x=x, y=y)

# ------------------------------------------------------------------ vidro etéreo
def crystal_mat(name, hue):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; L = nt.links.new
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[0.55 + 0.45 * c for c in hue], 1)
    b.inputs['Transmission Weight'].default_value = 0.95; b.inputs['Roughness'].default_value = 0.05; b.inputs['IOR'].default_value = 1.55
    b.inputs['Coat Weight'].default_value = 0.4
    # emissão nas bordas (Fresnel) com gradiente ciano → magenta ao longo do cristal
    fr = nt.nodes.new('ShaderNodeFresnel'); fr.inputs['IOR'].default_value = 1.55
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1.0; mr.inputs['From Max'].default_value = 1.0
    L(sep.outputs['Z'], mr.inputs['Value'])
    mx = nt.nodes.new('ShaderNodeMixRGB'); mx.inputs[1].default_value = (*SKY, 1); mx.inputs[2].default_value = (*ORCH, 1)
    L(mr.outputs[0], mx.inputs[0]); L(mx.outputs[0], b.inputs['Emission Color'])
    st = nt.nodes.new('ShaderNodeValue'); st.name = 'glow'
    pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.6; L(fr.outputs[0], pw.inputs[0])
    mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L(pw.outputs[0], mu.inputs[0]); L(st.outputs[0], mu.inputs[1])
    L(mu.outputs[0], b.inputs['Emission Strength'])
    m.use_screen_refraction = True; m.refraction_depth = 0.25; m.blend_method = 'BLEND'; m.show_transparent_back = False
    m.shadow_method = 'NONE'
    return m, st.outputs[0]

def crystal_mesh(name, r, h, tip):
    bm = bmesh.new()
    lo = [bm.verts.new((r * math.cos(k * math.tau / 6), r * math.sin(k * math.tau / 6), -h / 2)) for k in range(6)]
    hi = [bm.verts.new((r * math.cos(k * math.tau / 6), r * math.sin(k * math.tau / 6), h / 2)) for k in range(6)]
    t1 = bm.verts.new((0, 0, h / 2 + tip)); t0 = bm.verts.new((0, 0, -h / 2 - tip * 0.55))
    for k in range(6):
        a, b = k, (k + 1) % 6
        bm.faces.new((lo[a], lo[b], hi[b], hi[a]))
        bm.faces.new((hi[a], hi[b], t1)); bm.faces.new((lo[b], lo[a], t0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); link(ob)
    bv = ob.modifiers.new('bevel', 'BEVEL'); bv.width = r * 0.06; bv.segments = 2; bv.limit_method = 'ANGLE'
    return ob

# foto e aro
photo = disc('photo', 0.0, R, 128); photo.location = scr(0, 0, 0.4); scr.face(photo)
photo.data.materials.append(emit_mat('photo', (0.008, 0.01, 0.025), 1.0))
rim_m = add_mat('rim', SKY, 0.0)
rim = disc('rimc', R, R + 0.022, 128); rim.location = scr(0, 0, 0.38); scr.face(rim); rim.data.materials.append(rim_m)
keys(strength(rim_m), [(0, 0.0), (10, 0.0), (28, 3.0), (75, 2.6), (N - 1, 1.6)])

# arco de 10 cristais: 7 grandes contornando a foto, 3 pequenos no alto à direita
specs = []
arc = [math.radians(a) for a in (205, 180, 155, 128, 100, 245, 270)]          # grandes
for i, a in enumerate(arc):
    specs.append(dict(x=math.cos(a) * R * 1.55, y=math.sin(a) * R * 1.35, r=rng.uniform(0.15, 0.22), h=rng.uniform(0.55, 0.95), big=True))
for i, (x, y) in enumerate([(R * 1.25, R * 1.25), (R * 1.75, R * 0.85), (R * 1.6, R * 1.55)]):  # pequenos (cima-direita)
    specs.append(dict(x=x, y=y, r=rng.uniform(0.09, 0.11), h=rng.uniform(0.3, 0.4), big=False))
order = sorted(range(10), key=lambda k: math.atan2(specs[k]['y'], specs[k]['x']), reverse=True)

glows = []
for n_, idx in enumerate(order):
    sp = specs[idx]; hue = SKY if n_ % 2 else ORCH
    ob = crystal_mesh(f'cr{idx}', sp['r'], sp['h'], sp['r'] * 1.6)
    m, st = crystal_mat(f'crm{idx}', hue); ob.data.materials.append(m); glows.append(st)
    tilt = Vector((rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35), rng.uniform(0, math.tau)))
    dp = rng.uniform(-1.1, -0.3); t0 = 2 + n_ * 2; ph = rng.uniform(0, math.tau)
    out_t = 75 + (n_ % 7) * 4 if sp['big'] else None
    for f in range(0, N, 2):
        # nascimento com passada 0 → 1,08 → 1,0
        u = (f - t0) / 8
        sc = 0.0 if u < 0 else (1.08 * ease(min(u, 1), 'out') if u < 1 else 1.08 - 0.08 * ease(min(1, (f - t0 - 8) / 6)))
        if out_t is not None and f > out_t:
            sc *= 1 - ease(min(1, (f - out_t) / 14), 'in')
        bob = 0.09 * math.sin((f - t0) * 0.11 + ph) * ease(min(1, max(0, (f - 20) / 15)))
        rise = (1 - ease(min(1, max(0, u)), 'out')) * -0.6
        ob.location = scr(sp['x'], sp['y'] + bob + rise, dp)
        rad = (scr.right * sp['x'] + scr.up * sp['y']).normalized()
        q = (rad + scr.right * tilt.x * 0.6 + scr.up * tilt.y * 0.6 - scr.view * 0.25).normalized().to_track_quat('Z', 'Y')
        ob.rotation_mode = 'QUATERNION'
        ob.rotation_quaternion = q @ Matrix.Rotation(tilt.z + f * 0.02, 4, 'Z').to_quaternion() @ Matrix.Rotation(0.06 * math.sin(f * 0.07 + ph), 4, 'X').to_quaternion()
        ob.scale = (sc,) * 3
        for p in ('location', 'rotation_quaternion', 'scale'): ob.keyframe_insert(p, frame=f)
    keys(st, [(0, 0.0), (t0, 0.0), (t0 + 6, 6.0), (t0 + 14, 3.0), (N - 1, 3.2 if not sp['big'] else 2.4)])
    # lampejo de nascimento
    fl = glow(scr, f'birth{idx}', hue, 0.9, dp - 0.1, [(0, 0.0), (t0, 0.0), (t0 + 3, 1.2), (t0 + 12, 0.0)], 2.4, x=sp['x'], y=sp['y'])

# duas luzes coloridas orbitando o arco
for i, (c, ph) in enumerate([(SKY, 0.0), (ORCH, math.pi)]):
    ld = bpy.data.lights.new(f'orb{i}', 'AREA'); ld.color = c; ld.size = 1.2; ld.energy = 0
    ob = bpy.data.objects.new(f'orb{i}', ld); link(ob)
    dg = glow(scr, f'orbg{i}', c, 0.7, 0, [(0, 0.0), (20, 0.0), (32, 0.9), (75, 0.9), (N - 1, 0.5)], 2.6)
    for f in range(0, N, 2):
        a = ph + f / N * math.tau * 1.2
        ob.location = scr(math.cos(a) * R * 2.0, math.sin(a) * R * 1.6, -1.8 + 0.8 * math.sin(a))
        ob.rotation_euler = (Vector((0, 0, 0)) - ob.location).to_track_quat('-Z', 'Y').to_euler()
        ob.keyframe_insert('location', frame=f); ob.keyframe_insert('rotation_euler', frame=f)
        dg.location = ob.location; dg.keyframe_insert('location', frame=f)
    keys(ld, [(0, 0.0), (20, 0.0), (32, 700.0), (75, 700.0), (N - 1, 380.0)], path='energy')
    # o próprio brilho da luz, visível
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.035)
    dot = bpy.context.active_object; dot.data.materials.append(emit_mat(f'orbdot{i}', c, 14.0)); dot.parent = ob

ld = bpy.data.lights.new('key', 'AREA'); ld.energy = 260; ld.size = 8; ld.color = (0.85, 0.9, 1.0)
k = bpy.data.objects.new('key', ld); link(k); k.location = (0, -6, 4); k.rotation_euler = (Vector((0, 0, 0)) - k.location).to_track_quat('-Z', 'Y').to_euler()

# pó de éter quando os grandes se desfazem
burst(scr, 40, [SKY, ORCH, (1, 1, 1)], 76, 112, dist=(0.4, 1.6), size=(0.01, 0.025), strength_=8.0, seed=5, depth=(-1, 0.5),
      origin=(-R * 0.6, -R * 0.2, -0.7))

camera_move(cam, [(0, -0.4), (40, 0.2), (N - 1, 0.6)])
still_or_anim(s, OUT)
