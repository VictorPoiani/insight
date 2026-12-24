"""
Vórtice Cósmico (Cósmico, lendária) — 1,9 s.
Uma galáxia espiral gira cada vez mais rápido, as estrelas viram riscos de
hiperespaço, a câmera mergulha no núcleo e tudo explode em luz.
"""
import bpy, math, random, sys, os
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 57; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.95, 0.08, 6.5))
rng = random.Random(77)
cam = camera((0, -14, 0), (0, 0, 0), lens=58 if PORTRAIT else 48, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
BOOM = F(0.7)

backdrop(scr, 20, [(0, (0.012, 0.004, 0.028)), (0.4, (0.003, 0.001, 0.01)), (1, (0, 0, 0))], size=40)

def spiral_material(name, cols, twist=2.6, arms=2, gain_keys=None, k=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    ad = nt.nodes.new('ShaderNodeAddShader')
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    ang = nt.nodes.new('ShaderNodeMath'); ang.operation = 'ARCTAN2'; nt.links.new(sep.outputs['Y'], ang.inputs[0]); nt.links.new(sep.outputs['X'], ang.inputs[1])
    ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; nt.links.new(tc.outputs['Object'], ln.inputs[0])
    lg = nt.nodes.new('ShaderNodeMath'); lg.operation = 'LOGARITHM'; lg.inputs[1].default_value = 2.718
    mx0 = nt.nodes.new('ShaderNodeMath'); mx0.operation = 'MAXIMUM'; mx0.inputs[1].default_value = 0.02
    nt.links.new(ln.outputs['Value'], mx0.inputs[0]); nt.links.new(mx0.outputs[0], lg.inputs[0])
    tw = nt.nodes.new('ShaderNodeMath'); tw.operation = 'MULTIPLY'; tw.inputs[1].default_value = twist; nt.links.new(lg.outputs[0], tw.inputs[0])
    sp = nt.nodes.new('ShaderNodeMath'); sp.operation = 'ADD'; nt.links.new(ang.outputs[0], sp.inputs[0]); nt.links.new(tw.outputs[0], sp.inputs[1])
    am = nt.nodes.new('ShaderNodeMath'); am.operation = 'MULTIPLY'; am.inputs[1].default_value = arms; nt.links.new(sp.outputs[0], am.inputs[0])
    cs = nt.nodes.new('ShaderNodeMath'); cs.operation = 'COSINE'; nt.links.new(am.outputs[0], cs.inputs[0])
    arm = nt.nodes.new('ShaderNodeMapRange'); arm.inputs['From Min'].default_value = -0.2; arm.inputs['From Max'].default_value = 1.0
    nt.links.new(cs.outputs[0], arm.inputs['Value'])
    ap = nt.nodes.new('ShaderNodeMath'); ap.operation = 'POWER'; ap.inputs[1].default_value = 1.6; nt.links.new(arm.outputs[0], ap.inputs[0])
    # ruído de poeira seguindo a espiral
    cmb = nt.nodes.new('ShaderNodeCombineXYZ')
    c2 = nt.nodes.new('ShaderNodeMath'); c2.operation = 'COSINE'; nt.links.new(sp.outputs[0], c2.inputs[0])
    s2 = nt.nodes.new('ShaderNodeMath'); s2.operation = 'SINE'; nt.links.new(sp.outputs[0], s2.inputs[0])
    nt.links.new(c2.outputs[0], cmb.inputs[0]); nt.links.new(s2.outputs[0], cmb.inputs[1]); nt.links.new(ln.outputs['Value'], cmb.inputs[2])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.2; nz.inputs['Detail'].default_value = 9; nz.inputs['Roughness'].default_value = 0.65
    nt.links.new(cmb.outputs[0], nz.inputs['Vector'])
    nr = nt.nodes.new('ShaderNodeMapRange'); nr.inputs['From Min'].default_value = 0.35; nr.inputs['From Max'].default_value = 0.75
    nt.links.new(nz.outputs['Fac'], nr.inputs['Value'])
    rad = nt.nodes.new('ShaderNodeMapRange'); rad.inputs['From Min'].default_value = 0.0; rad.inputs['From Max'].default_value = 1.0
    rad.inputs['To Min'].default_value = 1.0; rad.inputs['To Max'].default_value = 0.0
    nt.links.new(ln.outputs['Value'], rad.inputs['Value'])
    rp = nt.nodes.new('ShaderNodeMath'); rp.operation = 'POWER'; rp.inputs[1].default_value = 1.3; nt.links.new(rad.outputs[0], rp.inputs[0])
    m1 = nt.nodes.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; nt.links.new(ap.outputs[0], m1.inputs[0]); nt.links.new(nr.outputs[0], m1.inputs[1])
    m2 = nt.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; nt.links.new(m1.outputs[0], m2.inputs[0]); nt.links.new(rp.outputs[0], m2.inputs[1])
    # núcleo sempre aceso
    core = nt.nodes.new('ShaderNodeMath'); core.operation = 'POWER'; core.inputs[1].default_value = 14; nt.links.new(rad.outputs[0], core.inputs[0])
    m3 = nt.nodes.new('ShaderNodeMath'); m3.operation = 'ADD'; nt.links.new(m2.outputs[0], m3.inputs[0]); nt.links.new(core.outputs[0], m3.inputs[1])
    cr = nt.nodes.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
    el[0].position, el[0].color = 0.0, (*cols[0], 1); el[1].position, el[1].color = 1.0, (*cols[-1], 1)
    for i, c in enumerate(cols[1:-1], 1):
        e = el.new(i / (len(cols) - 1)); e.color = (*c, 1)
    nt.links.new(m3.outputs[0], cr.inputs[0])
    g = nt.nodes.new('ShaderNodeMath'); g.operation = 'MULTIPLY'; g.inputs[1].default_value = k
    nt.links.new(m3.outputs[0], g.inputs[0])
    nt.links.new(cr.outputs[0], em.inputs['Color']); nt.links.new(g.outputs[0], em.inputs['Strength'])
    nt.links.new(em.outputs[0], ad.inputs[0]); nt.links.new(tr.outputs[0], ad.inputs[1]); nt.links.new(ad.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'
    if gain_keys: keys(g.inputs[1], gain_keys)
    return m

gal = bpy.data.objects.new('galaxy', None); link(gal); gal.location = scr(0, 0, 2); scr.face(gal)
gal.rotation_mode = 'QUATERNION'; q0 = gal.rotation_euler.to_quaternion() @ Matrix.Rotation(0.35, 4, 'X').to_quaternion()
layers = [
    ('neb_a', 6.5, [(0.12, 0.02, 0.25), (0.45, 0.12, 0.8), (0.9, 0.35, 0.95), (1, 0.85, 1)], 2.4, 2, 0.0, 1.5),
    ('neb_b', 5.2, [(0.02, 0.06, 0.25), (0.15, 0.45, 1.0), (0.55, 0.85, 1.0), (1, 1, 1)], 3.1, 3, 0.4, 1.0),
    ('neb_c', 7.8, [(0.15, 0.0, 0.1), (0.85, 0.2, 0.55), (1.0, 0.6, 0.8), (1, 1, 1)], 1.8, 2, -0.6, 0.6),
]
spins = []
for name, size, cols, twist, arms, z, k in layers:
    ob = plane(name); ob.parent = gal; ob.scale = (size, size, 1); ob.location.z = z
    ob.data.materials.append(spiral_material(name, cols, twist, arms, [(0, 0.0), (F(0.1), k * 0.6), (F(0.55), k * 0.9), (BOOM - 1, k * 1.25), (BOOM + 3, k * 1.4), (F(0.9), 0.0)], k))
    spins.append(ob)
# giro acelerando (e cada camada com velocidade própria)
for f in range(0, N):
    t = f / (N - 1); ang = 1.2 * t + 5.0 * t ** 3
    for i, ob in enumerate(spins):
        ob.rotation_euler = (0, 0, -ang * (1 + i * 0.25)); ob.keyframe_insert('rotation_euler', frame=f)
    gal.rotation_quaternion = q0; gal.keyframe_insert('rotation_quaternion', frame=f)
anim_scale(gal, [(0, 0.55), (F(0.4), 0.9), (BOOM - 2, 1.05), (BOOM, 0.4), (BOOM + 4, 2.2), (N - 1, 3.4)])

# estrelas → riscos de hiperespaço
st_mats = [add_mat(f'st{i}', c, 3.0) for i, c in enumerate([(1, 1, 1), (0.75, 0.8, 1.0), (0.85, 0.7, 1.0)])]
for i in range(170):
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.012, depth=1.0)
    ob = bpy.context.active_object; ob.data.materials.append(st_mats[i % 3])
    x, y = rng.uniform(-11, 11), rng.uniform(-7, 7)
    d = math.hypot(x, y)
    if d < 1.0: x, y = x + 1.5, y + 1.5
    z0 = rng.uniform(2, 14)
    ob.location = scr(x, y, z0); ob.rotation_euler = scr.view.to_track_quat('Z', 'Y').to_euler()
    for f in range(0, N, 2):
        t = f / (N - 1)
        speed = 0.15 + 22 * max(0, t - 0.3) ** 2.2
        travel = 0.6 * t + 6 * max(0, t - 0.3) ** 2.5
        z = z0 - travel * 3
        ob.location = scr(x, y, z)
        L = 0.04 + speed * 0.9
        sc = 1.0 if z > -12 else 0.0
        ob.scale = (sc, sc, L * sc)
        ob.keyframe_insert('location', frame=f); ob.keyframe_insert('scale', frame=f)

glow(scr, 'core', (0.85, 0.75, 1.0), 1.2, 1.5, [(0, 0.2), (F(0.5), 0.6), (BOOM - 2, 1.2), (BOOM, 4.0), (BOOM + 4, 0.8), (N - 1, 0.2)], 3.4)
glow(scr, 'halo', (0.4, 0.25, 0.9), 7.0, 3.0, [(0, 0.03), (F(0.5), 0.08), (BOOM, 0.25), (N - 1, 0.05)], 2.2)
glow(scr, 'flash', (0.55, 0.4, 1.0), 16.0, -3.0, [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 2, 0.28), (F(0.92), 0.0)], 3.0)
shockwave(scr, (0.8, 0.7, 1.0), BOOM, F(0.95), s0=0.6, s1=10, strength_=6, minor=0.03, depth=1.0)
shockwave(scr, (0.45, 0.6, 1.0), BOOM + 2, F(0.97), s0=0.5, s1=7, strength_=3, minor=0.07, depth=1.2)
burst(scr, 60, [(1, 1, 1), (0.8, 0.6, 1.0), (0.5, 0.75, 1.0)], BOOM, N - 1, dist=(3, 11), size=(0.012, 0.03), strength_=6, seed=8, stretch=2.0)

camera_move(cam, [(0, 0.0), (F(0.35), 1.0), (BOOM, 6.5), (N - 1, 7.5)], shake=(BOOM, BOOM + 10, 0.12))
# rolagem leve que acompanha o giro
r0 = cam.rotation_euler.copy()
for fc in cam.animation_data.action.fcurves:
    pass
still_or_anim(s, OUT)
