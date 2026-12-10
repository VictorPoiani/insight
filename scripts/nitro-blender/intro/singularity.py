"""
Singularidade Prismática (abertura do Nível 5).
Estrelas são sugadas por um buraco negro com disco de acreção em espectro e
lente gravitacional; tudo colapsa num ponto e explode em luz prismática.
Uso: blender -b -P singularity.py -- <saida> <w> <h> [fps] [--still 10,40]
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

OUT, W, H, FPS = args()
PORTRAIT = H > W
N = 78                                  # 2,6 s
F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(1.0, 0.05, 5.5))
rng = random.Random(505)
cam = camera((0, -13, 2.3), (0, 0, 0.15), lens=50, portrait=PORTRAIT)
if PORTRAIT: cam.data.lens = 56
scr = Screen(cam, (0, 0, 0))
GOOGLE = [(0.26, 0.52, 0.96), (0.2, 0.66, 0.33), (0.98, 0.74, 0.02), (0.92, 0.26, 0.21)]
COL = F(0.62); BOOM = F(0.70)          # colapso e explosão

# ---------------------------------------------------------------- fundo e estrelas
bg = plane('bg'); bg.location = scr(0, 0, 14); bg.scale = (30, 30, 1); scr.face(bg)
m = bpy.data.materials.new('bg'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
tc = nt.nodes.new('ShaderNodeTexCoord'); gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'
cr = nt.nodes.new('ShaderNodeValToRGB')
cr.color_ramp.elements[0].color = (0, 0, 0, 1); cr.color_ramp.elements[1].color = (0.006, 0.004, 0.018, 1)
nt.links.new(tc.outputs['Object'], gr.inputs[0]); nt.links.new(gr.outputs[1], cr.inputs[0]); nt.links.new(cr.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], o.inputs[0])
bg.data.materials.append(m)
keys(em.inputs['Strength'], [(0, 0.0), (F(0.06), 1.0), (BOOM, 1.0), (F(0.74), 1.4), (N - 1, 1.0)])

# estrelas: espiral para dentro, cada vez mais rápido
star_root = bpy.data.objects.new('stars', None); link(star_root); star_root.location = scr(0, 0, 3)
smats = [emit_mat(f'st{i}', c, k) for i, (c, k) in enumerate([((1, 1, 1), 3.0), ((0.78, 0.82, 1.0), 2.4), ((1.0, 0.9, 0.6), 2.4)])]
stars = []
for i in range(220):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.012, 0.035) * (1.8 if rng.random() < 0.06 else 1))
    ob = bpy.context.active_object; ob.data.materials.append(smats[i % 3])
    a = rng.uniform(0, 2 * math.pi); r = math.sqrt(rng.uniform(0.02, 1)) * 13
    dep = rng.uniform(-1, 5)
    stars.append((ob, a, r, dep))
for f in range(0, N, 2):
    t = f / COL
    for ob, a, r, dep in stars:
        if t <= 1:
            k = t ** 1.8
            rr = r * (1 - 0.82 * k); aa = a + 2.2 * k * (6 / (r + 2))
            ob.location = scr(math.cos(aa) * rr, math.sin(aa) * rr * 0.9, dep)
            sc = 1.0 if t > 0.05 else t / 0.05
            sc *= 1 - 0.7 * k
        else:
            sc = 0.0
        ob.scale = (sc,) * 3
        ob.keyframe_insert('location', frame=f); ob.keyframe_insert('scale', frame=f)

# ---------------------------------------------------------------- material do disco
def disk_material(name, gain=1.0, r0=1.45, r1=4.6):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mx = nt.nodes.new('ShaderNodeMixShader')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    ang = nt.nodes.new('ShaderNodeMath'); ang.operation = 'ARCTAN2'
    nt.links.new(sep.outputs['Y'], ang.inputs[0]); nt.links.new(sep.outputs['X'], ang.inputs[1])
    ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; nt.links.new(tc.outputs['Object'], ln.inputs[0])
    # r normalizado: 0 na borda interna (1.45), 1 na externa (4.6)
    rn = nt.nodes.new('ShaderNodeMapRange'); rn.inputs['From Min'].default_value = r0; rn.inputs['From Max'].default_value = r1
    nt.links.new(ln.outputs['Value'], rn.inputs['Value'])
    # cor em espectro pelo ângulo (quatro cores do Google, contínuas)
    an = nt.nodes.new('ShaderNodeMapRange'); an.inputs['From Min'].default_value = -math.pi; an.inputs['From Max'].default_value = math.pi
    nt.links.new(ang.outputs[0], an.inputs['Value'])
    spec = nt.nodes.new('ShaderNodeValToRGB'); el = spec.color_ramp.elements
    el[0].position = 0.0; el[0].color = (*GOOGLE[0], 1); el[1].position = 1.0; el[1].color = (*GOOGLE[0], 1)
    for k, c in enumerate(GOOGLE[1:], 1):
        e = el.new(k / 4); e.color = (*c, 1)
    nt.links.new(an.outputs[0], spec.inputs[0])
    # borda interna branca e quente
    hot = nt.nodes.new('ShaderNodeMix'); hot.data_type = 'RGBA'
    hr = nt.nodes.new('ShaderNodeMath'); hr.operation = 'POWER'; hr.inputs[1].default_value = 0.22
    nt.links.new(rn.outputs[0], hr.inputs[0])
    nt.links.new(hr.outputs[0], hot.inputs['Factor'])
    hot.inputs['A'].default_value = (1, 0.97, 0.92, 1); nt.links.new(spec.outputs[0], hot.inputs['B'])
    # estrias que giram (ruído em coordenadas polares)
    cmb = nt.nodes.new('ShaderNodeCombineXYZ')
    mr = nt.nodes.new('ShaderNodeMath'); mr.operation = 'MULTIPLY'; mr.inputs[1].default_value = 3.2
    ma = nt.nodes.new('ShaderNodeMath'); ma.operation = 'MULTIPLY'; ma.inputs[1].default_value = 1.4
    nt.links.new(ln.outputs['Value'], mr.inputs[0]); nt.links.new(ang.outputs[0], ma.inputs[0])
    nt.links.new(mr.outputs[0], cmb.inputs['X']); nt.links.new(ma.outputs[0], cmb.inputs['Y'])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6; nz.inputs['Detail'].default_value = 6; nz.inputs['Roughness'].default_value = 0.6
    nt.links.new(cmb.outputs[0], nz.inputs['Vector'])
    nr = nt.nodes.new('ShaderNodeMapRange'); nr.inputs['From Min'].default_value = 0.3; nr.inputs['From Max'].default_value = 0.75
    nr.inputs['To Min'].default_value = 0.6; nr.inputs['To Max'].default_value = 1.25
    nt.links.new(nz.outputs['Fac'], nr.inputs['Value'])
    # queda radial (some na borda externa) e lado que vem na nossa direção mais claro
    fall = nt.nodes.new('ShaderNodeMath'); fall.operation = 'SUBTRACT'; fall.inputs[0].default_value = 1.0
    nt.links.new(rn.outputs[0], fall.inputs[1])
    fp = nt.nodes.new('ShaderNodeMath'); fp.operation = 'POWER'; fp.inputs[1].default_value = 1.7
    nt.links.new(fall.outputs[0], fp.inputs[0])
    dop = nt.nodes.new('ShaderNodeMapRange'); dop.inputs['From Min'].default_value = -4.6; dop.inputs['From Max'].default_value = 4.6
    dop.inputs['To Min'].default_value = 0.55; dop.inputs['To Max'].default_value = 1.5
    nt.links.new(sep.outputs['X'], dop.inputs['Value'])
    m1 = nt.nodes.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; nt.links.new(fp.outputs[0], m1.inputs[0]); nt.links.new(nr.outputs[0], m1.inputs[1])
    m2 = nt.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; nt.links.new(m1.outputs[0], m2.inputs[0]); nt.links.new(dop.outputs[0], m2.inputs[1])
    gain_n = nt.nodes.new('ShaderNodeMath'); gain_n.operation = 'MULTIPLY'; gain_n.inputs[1].default_value = gain
    nt.links.new(m2.outputs[0], gain_n.inputs[0])
    st = nt.nodes.new('ShaderNodeMath'); st.operation = 'MULTIPLY'; st.inputs[1].default_value = 0.95
    nt.links.new(gain_n.outputs[0], st.inputs[0])
    nt.links.new(hot.outputs['Result'], em.inputs['Color']); nt.links.new(st.outputs[0], em.inputs['Strength'])
    cl = nt.nodes.new('ShaderNodeClamp'); nt.links.new(gain_n.outputs[0], cl.inputs[0])
    nt.links.new(cl.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'; m.show_transparent_back = True
    return m, gain_n

def annulus(name, r0, r1, seg=160):
    V, Fc = [], []
    for i in range(seg):
        a = i / seg * 2 * math.pi
        V += [(math.cos(a) * r0, math.sin(a) * r0, 0), (math.cos(a) * r1, math.sin(a) * r1, 0)]
    for i in range(seg):
        j = (i + 1) % seg
        Fc.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    return mesh_obj(name, V, Fc, smooth=True)

core = bpy.data.objects.new('core', None); link(core)
# disco quase de lado (o plano do mundo), girando
disk = annulus('disk', 1.45, 4.6); disk.parent = core
dmat, dgain = disk_material('disk'); disk.data.materials.append(dmat)
# imagem do disco curvada por cima e por baixo do buraco (lente gravitacional)
lens = annulus('lens', 1.07, 1.75); lens.location = scr(0, 0, 0.6); scr.face(lens); lens.parent = core
lmat, lgain = disk_material('lens', 0.8, r0=1.07, r1=1.75); lens.data.materials.append(lmat)
# horizonte de eventos: preto absoluto
bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, segments=64, ring_count=32); hole = bpy.context.active_object
hole.parent = core; hole.data.materials.append(emit_mat('hole', (0, 0, 0), 0.0))
for p in hole.data.polygons: p.use_smooth = True
# anel de fótons
bpy.ops.mesh.primitive_torus_add(major_radius=1.06, minor_radius=0.014, major_segments=128, minor_segments=8)
pr = bpy.context.active_object; scr.face(pr); pr.location = scr(0, 0, -0.05); pr.parent = core
prm = emit_mat('photon', (1, 0.95, 0.88), 6.0); pr.data.materials.append(prm)

for f, rz in [(0, 0.0), (N - 1, -7.5)]:
    disk.rotation_euler = (0, 0, rz); disk.keyframe_insert('rotation_euler', frame=f)
    lens.keyframe_insert('rotation_euler', frame=f)
for fc in disk.animation_data.action.fcurves:
    for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
# lente gira no próprio plano
lr = lens.rotation_euler.copy()
lens.animation_data_clear()
from mathutils import Matrix
base_q = lens.rotation_euler.to_quaternion()
lens.rotation_mode = 'QUATERNION'
for f in range(0, N, 3):
    lens.rotation_quaternion = base_q @ Matrix.Rotation(-7.5 * f / (N - 1), 4, 'Z').to_quaternion()
    lens.keyframe_insert('rotation_quaternion', frame=f)

# nasce, cresce, colapsa num ponto
for f, sc in [(0, 0.0), (F(0.05), 0.15), (F(0.3), 0.9), (F(0.55), 1.0), (COL - 3, 1.06), (COL + 2, 0.0), (N - 1, 0.0)]:
    core.scale = (sc,) * 3; core.keyframe_insert('scale', frame=f)
keys(dgain.inputs[1], [(0, 0.0), (F(0.2), 1.0), (F(0.55), 1.1), (COL, 1.6)])
keys(lgain.inputs[1], [(0, 0.0), (F(0.25), 1.0), (COL, 1.5)])

# brilho em volta do disco
glow(scr, 'diskglow', (0.45, 0.4, 1.0), 6.5, 1.5, [(0, 0.0), (F(0.3), 0.12), (COL - 2, 0.3), (COL + 1, 0.0), (N - 1, 0.0)], 2.4)
# ponto de colapso e explosão
glow(scr, 'pin', (1, 1, 1), 1.2, -1.0, [(0, 0.0), (COL - 2, 0.0), (COL + 1, 10.0), (BOOM, 4.0), (F(0.8), 0.6), (N - 1, 0.0)], 3.5)
glow(scr, 'flash', (0.45, 0.5, 1.0), 16.0, -2.0, [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 2, 0.4), (F(0.9), 0.0), (N - 1, 0.0)], 2.6)

# ---------------------------------------------------------------- raios prismáticos
rays = bpy.data.objects.new('rays', None); link(rays); rays.location = scr(0, 0, -0.5); scr.face(rays)
for i in range(28):
    a = i / 28 * 2 * math.pi + rng.uniform(-0.05, 0.05)
    L = rng.uniform(7, 13); w = rng.uniform(0.03, 0.08)
    ob = mesh_obj(f'ray{i}', [(0, -w, 0), (L, 0, 0), (0, w, 0), (-0.2, 0, 0)], [(0, 1, 2, 3)])
    ob.parent = rays; ob.rotation_euler = (0, 0, a)
    c = GOOGLE[i % 4] if i % 7 else (1, 1, 1)
    mm = emit_mat(f'ray{i}', c, 4.0); ob.data.materials.append(mm)
    st = mm.node_tree.nodes['Emission'].inputs['Strength']
    d = rng.randint(0, 2)
    for f, sx, v in [(0, 0.0, 0.0), (BOOM - 1 + d, 0.0, 0.0), (BOOM + 1 + d, 0.5, 4.5), (F(0.88), 1.0, 0.0), (N - 1, 1.0, 0.0)]:
        ob.scale = (sx, 1, 1); ob.keyframe_insert('scale', frame=f)
        st.default_value = v; st.keyframe_insert('default_value', frame=f)
    for fc in list(ob.animation_data.action.fcurves) + list(mm.node_tree.animation_data.action.fcurves):
        for kp in fc.keyframe_points:
            kp.interpolation = 'CONSTANT' if kp.co[0] < BOOM - 1 + d + 0.5 else 'CUBIC'

# onda de choque em espectro (quatro anéis levemente defasados)
for k, c in enumerate(GOOGLE):
    bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=0.03, major_segments=128, minor_segments=8)
    ob = bpy.context.active_object; scr.face(ob); ob.location = scr(0, 0, -0.3)
    mm = emit_mat(f'wave{k}', c, 6.0); ob.data.materials.append(mm)
    st = mm.node_tree.nodes['Emission'].inputs['Strength']
    t0 = BOOM + k
    for f, sc, v in [(0, 0.0, 0.0), (t0 - 1, 0.0, 0.0), (t0, 0.6, 7.0), (N - 1, 9.5 - k * 0.5, 0.0)]:
        ob.scale = (sc,) * 3; ob.keyframe_insert('scale', frame=f)
        st.default_value = v; st.keyframe_insert('default_value', frame=f)
    for fc in list(ob.animation_data.action.fcurves) + list(mm.node_tree.animation_data.action.fcurves):
        for kp in fc.keyframe_points:
            kp.interpolation = 'CONSTANT' if kp.co[0] < t0 else 'CUBIC'

# faíscas coloridas
spm = [emit_mat(f'sp{i}', c, 6.0) for i, c in enumerate(GOOGLE + [(1, 1, 1)])]
for i in range(48):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.03, 0.07))
    ob = bpy.context.active_object; ob.data.materials.append(spm[i % 5])
    a = rng.uniform(0, 2 * math.pi); dist = rng.uniform(3.5, 11); dep = rng.uniform(-4, 3); d = rng.uniform(0, 3)
    for f in range(0, N):
        t = (f - BOOM - d) / (N - 1 - BOOM - d)
        if t < 0:
            ob.location = scr(0, 0, 0); sc = 0.0
        else:
            k = ease(t, 'out')
            ob.location = scr(math.cos(a) * dist * k, math.sin(a) * dist * k, dep * k); sc = 1.5 * (1 - t) ** 0.6
        ob.scale = (sc,) * 3
        ob.keyframe_insert('location', frame=f); ob.keyframe_insert('scale', frame=f)

still_or_anim(s, OUT)
