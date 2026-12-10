"""
Ascensão Safira (abertura do Nível 4).
Estilhaços em espiral convergem e lapidam uma safira; o brilho percorre as
facetas, raios estalam e tudo estoura numa onda de choque.
Uso: blender -b -P sapphire.py -- <saida> <w> <h>
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

OUT, W, H, FPS = args()
PORTRAIT = H > W
N = 69                       # 2,3 s a 30 fps (igual à cena antiga)
F = lambda p: round(p * (N - 1))   # porcentagem da duração -> quadro
s = reset(OUT, W, H, FPS, N, bloom=(0.9, 0.09, 6.0))
rng = random.Random(404)

cam = camera((0, -9.5, 1.6), (0, 0, 0.35), lens=50, portrait=PORTRAIT)
if PORTRAIT:
    cam.data.lens = 60
VIEW = (Vector((0, 0, 0.35)) - cam.location).normalized()
RIGHT = VIEW.cross(Vector((0, 0, 1))).normalized()
UP = RIGHT.cross(VIEW).normalized()
C0 = Vector((0, 0, 0.35))
def scr(x, y, depth=0.0):
    """ponto no plano da tela (x para a direita, y para cima) em torno do centro"""
    return C0 + RIGHT * x + UP * y + VIEW * depth

# ---------------------------------------------------------------- fundo
bg = mesh_obj('bg', [(-1, 0, -1), (1, 0, -1), (1, 0, 1), (-1, 0, 1)], [(0, 1, 2, 3)])
bg.scale = (22, 1, 22); bg.location = (0, 9, 0.35)
m = bpy.data.materials.new('bg'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
tc = nt.nodes.new('ShaderNodeTexCoord'); gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'
mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.25, 1.25, 1.25)
cr = nt.nodes.new('ShaderNodeValToRGB')
cr.color_ramp.elements[0].color = (0.0, 0.0, 0.004, 1)
cr.color_ramp.elements[1].color = (0.02, 0.075, 0.2, 1)
e = cr.color_ramp.elements.new(0.55); e.color = (0.004, 0.015, 0.05, 1)
nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], gr.inputs[0])
nt.links.new(gr.outputs[1], cr.inputs[0]); nt.links.new(cr.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], o.inputs[0])
em.inputs['Strength'].default_value = 1.0
bg.data.materials.append(m)
bgs = em.inputs['Strength']
for f, v in [(0, 0.0), (F(0.08), 1.0), (F(0.66), 1.1), (F(0.72), 1.35), (N - 1, 1.0)]:
    bgs.default_value = v; bgs.keyframe_insert('default_value', frame=f)

# grade hexagonal (textura gerada pelo textures.py com o python do sistema)
import subprocess
HEX = os.path.join(OUT, 'hex.png')
if not os.path.exists(HEX):
    os.makedirs(OUT, exist_ok=True)
    subprocess.run(['python3', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'textures.py'), HEX], check=True)
hexim = bpy.data.images.load(HEX)

grid = mesh_obj('grid', [(-1, 0, -1), (1, 0, -1), (1, 0, 1), (-1, 0, 1)], [(0, 1, 2, 3)])
grid.data.uv_layers.new(); 
for i, l in enumerate(grid.data.uv_layers[0].data):
    l.uv = [(0, 0), (1, 0), (1, 1), (0, 1)][i]
grid.location = (0, 5, 0.35); grid.rotation_euler = (math.atan2(-VIEW.z, VIEW.y) * 0, 0, 0)
m = bpy.data.materials.new('grid'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
mx = nt.nodes.new('ShaderNodeMixShader'); tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = hexim
mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 0.0
em.inputs['Color'].default_value = (0.22, 0.74, 0.97, 1); em.inputs['Strength'].default_value = 0.9
nt.links.new(tx.outputs['Alpha'], mul.inputs[0]); nt.links.new(mul.outputs[0], mx.inputs[0])
nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
m.blend_method = 'BLEND'; m.shadow_method = 'NONE'; grid.data.materials.append(m)
ga = mul.inputs[1]
for f, v in [(0, 0.0), (F(0.25), 0.32), (F(0.6), 0.32), (F(0.72), 0.6), (F(0.85), 0.0)]:
    ga.default_value = v; ga.keyframe_insert('default_value', frame=f)
for f, sc in [(0, 13.0), (F(0.25), 9.5), (F(0.6), 9.0), (F(0.85), 7.5)]:
    grid.scale = (sc, 1, sc); grid.keyframe_insert('scale', frame=f)

# ---------------------------------------------------------------- safira
def brilliant():
    V, Fc = [], []
    def ring(n, r, z, off):
        i0 = len(V)
        for k in range(n):
            a = off + k * 2 * math.pi / n
            V.append((math.cos(a) * r, math.sin(a) * r, z))
        return i0
    T = ring(8, 0.56, 0.36, 0)                 # mesa
    M = ring(8, 0.80, 0.24, math.pi / 8)       # pontas das estrelas
    G = ring(16, 1.0, 0.05, 0)                 # cinta (topo)
    B = ring(16, 1.0, -0.05, 0)                # cinta (base)
    P = ring(8, 0.5, -0.5, 0)                  # pavilhão
    V.append((0, 0, -0.9)); C = len(V) - 1     # culaça
    Fc.append(tuple(T + k for k in range(8)))
    for k in range(8):
        k1 = (k + 1) % 8; km = (k - 1) % 8
        Fc.append((T + k, M + k, T + k1))                       # estrela
        Fc.append((T + k, M + km, G + 2 * k))                   # bezel (2 metades)
        Fc.append((T + k, G + 2 * k, M + k))
        Fc.append((M + k, G + 2 * k, G + 2 * k + 1))            # cinta superior
        Fc.append((M + k, G + 2 * k + 1, G + (2 * k + 2) % 16))
    for j in range(16):
        j1 = (j + 1) % 16
        Fc.append((G + j, B + j, B + j1, G + j1))
    for k in range(8):
        k1 = (k + 1) % 8
        Fc.append((B + 2 * k, P + k, B + 2 * k + 1))
        Fc.append((B + 2 * k + 1, P + k, P + k1))
        Fc.append((B + 2 * k + 1, P + k1, B + (2 * k + 2) % 16))
        Fc.append((P + k, C, P + k1))
    ob = mesh_obj('gem', V, Fc)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    return ob

def gem_material(name, boost=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    # base: azul profundo -> royal conforme a faceta encara a câmera
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.35
    base = nt.nodes.new('ShaderNodeValToRGB')
    base.color_ramp.elements[0].color = (0.05, 0.24, 0.8, 1)
    base.color_ramp.elements[1].color = (0.003, 0.008, 0.09, 1)
    mid = base.color_ramp.elements.new(0.4); mid.color = (0.012, 0.06, 0.42, 1)
    nt.links.new(lw.outputs['Facing'], base.inputs[0])
    # cada faceta com um tom levemente diferente (ruído pela normal achatada)
    wn = nt.nodes.new('ShaderNodeTexWhiteNoise'); wn.noise_dimensions = '3D'
    snap = nt.nodes.new('ShaderNodeVectorMath'); snap.operation = 'SNAP'; snap.inputs[1].default_value = (0.05, 0.05, 0.05)
    nt.links.new(geo.outputs['Normal'], snap.inputs[0]); nt.links.new(snap.outputs[0], wn.inputs['Vector'])
    rmp = nt.nodes.new('ShaderNodeMapRange'); rmp.inputs['To Min'].default_value = 0.55; rmp.inputs['To Max'].default_value = 1.45
    nt.links.new(wn.outputs['Value'], rmp.inputs['Value'])
    var = nt.nodes.new('ShaderNodeVectorMath'); var.operation = 'SCALE'
    nt.links.new(base.outputs[0], var.inputs[0]); nt.links.new(rmp.outputs[0], var.inputs['Scale'])
    acc = var.outputs[0]
    # três "luzes" calculadas por faceta: branco, ciano e violeta (dispersão)
    for d, col, pw, k in [((0.45, -0.7, 0.55), (1, 1, 1), 30, 2.4),
                          ((-0.75, -0.45, 0.35), (0.25, 0.8, 1.0), 16, 1.0),
                          ((0.15, -0.6, -0.75), (0.55, 0.3, 1.0), 12, 0.9),
                          ((-0.2, -0.95, 0.15), (0.75, 0.95, 1.0), 60, 2.0)]:
        dot = nt.nodes.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
        dot.inputs[1].default_value = Vector(d).normalized()
        nt.links.new(geo.outputs['Normal'], dot.inputs[0])
        mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; mx.inputs[1].default_value = 0
        pwn = nt.nodes.new('ShaderNodeMath'); pwn.operation = 'POWER'; pwn.inputs[1].default_value = pw
        sc = nt.nodes.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs[0].default_value = col
        nt.links.new(dot.outputs['Value'], mx.inputs[0]); nt.links.new(mx.outputs[0], pwn.inputs[0])
        sc.inputs['Scale'].default_value = k * boost
        mulk = nt.nodes.new('ShaderNodeMath'); mulk.operation = 'MULTIPLY'; mulk.inputs[1].default_value = k * boost
        nt.links.new(pwn.outputs[0], mulk.inputs[0]); nt.links.new(mulk.outputs[0], sc.inputs['Scale'])
        ad = nt.nodes.new('ShaderNodeVectorMath'); ad.operation = 'ADD'
        nt.links.new(acc, ad.inputs[0]); nt.links.new(sc.outputs[0], ad.inputs[1]); acc = ad.outputs[0]
    nt.links.new(acc, em.inputs['Color']); em.inputs['Strength'].default_value = 1.0
    nt.links.new(em.outputs[0], o.inputs[0])
    return m, em

pivot = bpy.data.objects.new('pivot', None); link(pivot)
pivot.location = C0
pivot.rotation_euler = (math.radians(62), 0, 0)   # mesa virada para a câmera
gem = brilliant(); gem.parent = pivot
gmat, gem_em = gem_material('gem'); gem.data.materials.append(gmat)
# traço fino nas arestas (leitura de desenho)
edges = brilliant(); edges.name = 'edges'; edges.parent = gem
wf = edges.modifiers.new('wf', 'WIREFRAME'); wf.thickness = 0.012; wf.use_replace = True
edges.data.materials.append(emit_mat('edge', (0.6, 0.88, 1.0), 0.9))

G0, G1 = F(0.40), F(0.47)       # a pedra nasce entre 40% e 47%
for f, sc in [(0, 0.0), (G0 - 1, 0.0), (G0 + 3, 1.18), (G1 + 2, 0.98), (F(0.68), 1.0), (F(0.72), 1.12), (N - 1, 1.08)]:
    gem.scale = (sc, sc, sc); gem.keyframe_insert('scale', frame=f)
for f, rz in [(G0, -1.4), (F(0.72), 0.55), (N - 1, 1.05)]:
    gem.rotation_euler = (0, 0, rz); gem.keyframe_insert('rotation_euler', frame=f)
gs = gem_em.inputs['Strength']
for f, v in [(G0, 2.2), (G1, 1.0), (F(0.69), 1.05), (F(0.72), 1.7), (N - 1, 1.3)]:
    gs.default_value = v; gs.keyframe_insert('default_value', frame=f)

# ---------------------------------------------------------------- estilhaços
def shard_mesh(i):
    l = rng.uniform(0.28, 0.5); w = rng.uniform(0.1, 0.17)
    V = [(0, 0, l), (w, 0, 0), (0, w * 0.6, -l * 0.15), (-w, 0, 0), (0, -w * 0.6, 0.05), (0, 0, -l * 0.7)]
    Fc = [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 1), (5, 2, 1), (5, 3, 2), (5, 4, 3), (5, 1, 4)]
    ob = mesh_obj(f'shard{i}', V, Fc)
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    return ob
smat, _ = gem_material('shard', boost=1.4)
trail = emit_mat('trail', (0.45, 0.8, 1.0), 3.0)
for i in range(14):
    sh = shard_mesh(i); sh.data.materials.append(smat)
    a0 = i / 14 * 2 * math.pi + rng.uniform(-0.2, 0.2)
    r0 = rng.uniform(4.2, 6.2); dep = rng.uniform(-2.0, 1.2)
    d0 = rng.uniform(0, 0.12); t_end = G0 + 1
    spin = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))) * rng.uniform(5, 9)
    for f in range(0, t_end + 1, 1):
        t = (f / t_end - d0) / (1 - d0)
        k = (t ** 2.2) if t > 0 else 0.0
        r = r0 * (1 - k); a = a0 + 1.5 * k
        sh.location = scr(math.cos(a) * r, math.sin(a) * r * 0.85, dep * (1 - k))
        sh.rotation_euler = tuple(spin * k)
        sh.keyframe_insert('location', frame=f); sh.keyframe_insert('rotation_euler', frame=f)
    for f, sc in [(0, 1.0), (t_end - 2, 0.9), (t_end, 0.0)]:
        sh.scale = (sc,) * 3; sh.keyframe_insert('scale', frame=f)

# ---------------------------------------------------------------- brilho (sprites)
def glow(name, color, size, depth, keys, falloff=2.2):
    ob = mesh_obj(name, [(-1, 0, -1), (1, 0, -1), (1, 0, 1), (-1, 0, 1)], [(0, 1, 2, 3)])
    ob.location = scr(0, 0, depth); ob.scale = (size, 1, size)
    c = ob.constraints.new('TRACK_TO'); c.target = cam; c.track_axis = 'TRACK_NEGATIVE_Y'; c.up_axis = 'UP_Z'
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    ad = nt.nodes.new('ShaderNodeAddShader')
    tc = nt.nodes.new('ShaderNodeTexCoord'); gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'
    pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = falloff
    mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'
    nt.links.new(tc.outputs['Object'], gr.inputs[0]); nt.links.new(gr.outputs[1], pw.inputs[0])
    nt.links.new(pw.outputs[0], mu.inputs[0])
    em.inputs['Color'].default_value = (*color, 1)
    nt.links.new(mu.outputs[0], em.inputs['Strength'])
    nt.links.new(em.outputs[0], ad.inputs[0]); nt.links.new(tr.outputs[0], ad.inputs[1]); nt.links.new(ad.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'; m.show_transparent_back = True
    ob.data.materials.append(m)
    for f, v in keys:
        mu.inputs[1].default_value = v; mu.inputs[1].keyframe_insert('default_value', frame=f)
    return ob, mu

glow('core', (0.3, 0.7, 1.0), 2.4, 1.2, [(0, 0.0), (F(0.3), 0.25), (G0, 3.0), (G0 + 5, 0.45), (F(0.69), 0.5), (F(0.72), 2.0), (F(0.8), 0.7), (N - 1, 0.5)], 2.6)
glow('halo', (0.1, 0.35, 0.9), 5.0, 2.0, [(0, 0.0), (G0, 0.35), (G1, 0.18), (F(0.72), 0.7), (N - 1, 0.3)], 2.0)
fl, _ = glow('flash', (0.25, 0.6, 1.0), 14.0, -2.0, [(0, 0.0), (F(0.69), 0.0), (F(0.73), 0.6), (F(0.88), 0.0), (N - 1, 0.0)], 2.4)

# ---------------------------------------------------------------- raios
amat = emit_mat('arc', (0.75, 0.93, 1.0), 4.0)
for i in range(5):
    a = i / 5 * 2 * math.pi + 0.4
    pts = []
    for k in range(8):
        r = 0.95 + k * 0.48
        j = (rng.random() - 0.5) * 0.38 if k else 0
        pts.append(scr(math.cos(a + j) * r, math.sin(a + j) * r * 0.9, -0.3))
    cu = bpy.data.curves.new(f'arc{i}', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.011
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, v in zip(sp.points, pts): p.co = (*v, 1)
    ob = link(bpy.data.objects.new(f'arc{i}', cu)); cu.materials.append(amat)
    st = F(0.42 + i * 0.03)
    for f in range(0, N):
        rel = f - st
        vis = rel in (0, 1, 3, 4, 6, 8)
        ob.hide_render = not vis; ob.keyframe_insert('hide_render', frame=f)

# ---------------------------------------------------------------- onda de choque
def ring(name, minor, color, t0, t1, s0, s1, e0):
    bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=minor, major_segments=96, minor_segments=8)
    ob = bpy.context.active_object; ob.name = name
    ob.location = C0
    ob.rotation_euler = (math.pi / 2 + math.atan2(VIEW.z, VIEW.y) * -1, 0, 0)
    m = emit_mat(name, color, e0); ob.data.materials.append(m)
    st = m.node_tree.nodes['Emission'].inputs['Strength']
    for f, sc, v in [(0, 0.0, 0.0), (t0 - 1, 0.0, 0.0), (t0, s0, e0), (t1, s1, 0.0), (N - 1, s1, 0.0)]:
        ob.scale = (sc,) * 3; ob.keyframe_insert('scale', frame=f)
        st.default_value = v; st.keyframe_insert('default_value', frame=f)
    fc = ob.animation_data.action.fcurves
    for c in fc:
        for kp in c.keyframe_points:
            kp.interpolation = 'CUBIC' if kp.co[0] >= t0 else 'CONSTANT'
    return ob
ring('wave', 0.03, (0.65, 0.9, 1.0), F(0.7), F(0.95), 1.0, 9.0, 5.0)
ring('wave2', 0.09, (0.2, 0.55, 1.0), F(0.71), F(0.95), 0.9, 6.5, 1.6)

# ---------------------------------------------------------------- faíscas
cols = [(0.88, 0.95, 1.0), (0.49, 0.83, 0.99), (1, 1, 1), (0.58, 0.77, 0.99)]
smats = [emit_mat(f'sp{i}', c, 5.0) for i, c in enumerate(cols)]
T0 = F(0.7)
for i in range(40):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.025, 0.06))
    ob = bpy.context.active_object; ob.data.materials.append(smats[i % 4])
    a = rng.uniform(0, 2 * math.pi); dist = rng.uniform(3, 9); dep = rng.uniform(-3, 2)
    d = rng.uniform(0, 3)
    for f in range(0, N):
        t = (f - T0 - d) / (N - 1 - T0 - d)
        if t < 0:
            ob.location = C0; sc = 0.0
        else:
            k = ease(t, 'out')
            ob.location = scr(math.cos(a) * dist * k, math.sin(a) * dist * k - k * k * 0.6, dep * k)
            sc = 1.6 * (1 - t) ** 0.7
        ob.scale = (sc,) * 3
        ob.keyframe_insert('location', frame=f); ob.keyframe_insert('scale', frame=f)

# poeira de luz flutuando no fundo (profundidade)
dmat = emit_mat('dust', (0.4, 0.7, 1.0), 1.4)
for i in range(60):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.012, 0.03))
    ob = bpy.context.active_object; ob.data.materials.append(dmat)
    p0 = scr(rng.uniform(-9, 9), rng.uniform(-6, 6), rng.uniform(1, 6))
    v = Vector((rng.uniform(-1, 1), 0, rng.uniform(0.2, 1))) * 0.6
    ob.location = p0; ob.keyframe_insert('location', frame=0)
    ob.location = p0 + v; ob.keyframe_insert('location', frame=N - 1)

if '--still' in sys.argv:
    fr = int(sys.argv[sys.argv.index('--still') + 1])
    s.frame_set(fr); s.render.filepath = OUT.rstrip('/') + f'/still_{fr:03d}.png'
    bpy.ops.render.render(write_still=True)
else:
    render()
