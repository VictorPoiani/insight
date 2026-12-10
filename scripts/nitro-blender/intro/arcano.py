"""
Selo Arcano & Runas Flutuantes (Celestial / alta fantasia, lendária) — 4,0 s (120 quadros).
Um círculo mágico de anéis rúnicos concêntricos surge atrás da foto, os anéis giram em
sentidos opostos, disparam um clarão dourado-celeste e deixam faíscas arcanas no ar.

 1–30  Invocação: os anéis crescem de 0 a 1 (4 quadros entre camadas) girando rápido
       (externo +180°, intermediário −270°).
30–45  Ativação: emissão salta de 2 para 8 no quadro 35 e assenta em 2,5; 60 fagulhas sobem.
45–120 Dissipação: a rotação desacelera e o alfa cai até 0,15, sobrando um brilho na borda.
"""
import bpy, math, random, sys, os
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 120
s = reset(OUT, W, H, FPS, N, bloom=(0.75, 0.1, 6.5))
rng = random.Random(1909)
cam = camera((0, -12, 0), (0, 0, 0), lens=48 if PORTRAIT else 46, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
U = 1.55                         # unidade: raio da foto ≈ 0,85 U
Z = 0.45 * U * 0.25              # anéis um pouco acima do centro (área superior da foto)

BLUE, CYAN, GOLD = (0.044, 0.223, 0.922), (0.205, 0.651, 0.973), (0.965, 0.521, 0.018)   # #3B82F6, #7DD3FC, #FBBF24 (linear)

backdrop(scr, 10, [(0, (0.014, 0.024, 0.07)), (0.5, (0.003, 0.006, 0.02)), (1, (0.0, 0.0, 0.004))], size=15,
         keys_=[(0, 0.6), (35, 1.0), (60, 0.9), (N - 1, 0.8)])
starfield(scr, 160, depth=(6, 9.5), spread=13, size=(0.006, 0.016), strength_=1.6, seed=4)

# ------------------------------------------------------------------ material arcano
def arcane_mat(name, seed):
    """Emissão por Noise + ColorRamp (azul etéreo → ciano → dourado) e alfa com máscara radial.
    Devolve (material, nó de força, nó de alfa)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.noise_dimensions = '4D'; nz.inputs['Scale'].default_value = 2.2
    nz.inputs['Detail'].default_value = 4; nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    keys(nz.inputs['W'], [(0, seed), (N - 1, seed + 2.5)])
    cr = nt.nodes.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
    el[0].position, el[0].color = 0.3, (*BLUE, 1); el[1].position, el[1].color = 0.72, (*GOLD, 1)
    e = el.new(0.5); e.color = (*CYAN, 1)
    nt.links.new(nz.outputs['Fac'], cr.inputs[0]); nt.links.new(cr.outputs[0], em.inputs['Color'])
    st = nt.nodes.new('ShaderNodeValue'); st.name = 'force'; nt.links.new(st.outputs[0], em.inputs['Strength'])
    # máscara radial: mais forte na borda do anel, apaga para dentro (alfa global × máscara)
    ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; nt.links.new(tc.outputs['Object'], ln.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.0; mr.inputs['From Max'].default_value = 1.0
    mr.inputs['To Min'].default_value = 0.55; mr.inputs['To Max'].default_value = 1.0; nt.links.new(ln.outputs['Value'], mr.inputs['Value'])
    al = nt.nodes.new('ShaderNodeValue'); al.name = 'alpha'
    mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.use_clamp = True
    nt.links.new(mr.outputs[0], mu.inputs[0]); nt.links.new(al.outputs[0], mu.inputs[1])
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(mu.outputs[0], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'; m.show_transparent_back = True
    return m, st.outputs[0], al.outputs[0]

def ring_mesh(name, r, w, seg=192):
    return disc(name, r - w, r + w, seg)

def star8(name, R, w):
    """estrela de 8 pontas inscrita: dois quadrados girados (contorno com espessura)"""
    V, Fc = [], []
    for q in range(2):
        pts = [(R * math.cos(q * math.pi / 4 + k * math.pi / 2 + math.pi / 4), R * math.sin(q * math.pi / 4 + k * math.pi / 2 + math.pi / 4)) for k in range(4)]
        for k in range(4):
            a, b = Vector((*pts[k], 0)), Vector((*pts[(k + 1) % 4], 0))
            d = (b - a).normalized(); nrm = Vector((-d.y, d.x, 0)) * w
            i = len(V); V += [a - nrm, b - nrm, b + nrm, a + nrm]; Fc.append((i, i + 1, i + 2, i + 3))
    return mesh_obj(name, V, Fc)

def runes(name, R, n=24, s=0.065):
    """24 losangos/runas no anel intermediário (com um traço interno alternado)"""
    V, Fc = [], []
    for i in range(n):
        a = i / n * math.tau; ca, sa = math.cos(a), math.sin(a); cx, cy = ca * R, sa * R
        sz = s * (1.25 if i % 3 == 0 else 1.0)
        b = len(V); V += [(cx + ca * sz * 1.7, cy + sa * sz * 1.7, 0), (cx - sa * sz, cy + ca * sz, 0), (cx - ca * sz * 1.7, cy - sa * sz * 1.7, 0), (cx + sa * sz, cy - ca * sz, 0)]
        Fc.append((b, b + 1, b + 2, b + 3))
        if i % 2:
            r2 = R + sz * 3.0; w = 0.008
            b = len(V); V += [(ca * r2 - sa * sz, sa * r2 + ca * sz, 0), (ca * r2 - sa * sz + ca * w * 3, sa * r2 + ca * sz + sa * w * 3, 0),
                              (ca * r2 + sa * sz + ca * w * 3, sa * r2 - ca * sz + sa * w * 3, 0), (ca * r2 + sa * sz, sa * r2 - ca * sz, 0)]
            Fc.append((b, b + 1, b + 2, b + 3))
    return mesh_obj(name, V, Fc)

def ticks(name, R, n=96, l=0.05, w=0.006):
    V, Fc = [], []
    for i in range(n):
        a = i / n * math.tau; ca, sa = math.cos(a), math.sin(a); ll = l * (2 if i % 8 == 0 else 1)
        b = len(V); V += [(ca * R - sa * w, sa * R + ca * w, 0), (ca * (R + ll) - sa * w, sa * (R + ll) + ca * w, 0),
                          (ca * (R + ll) + sa * w, sa * (R + ll) - ca * w, 0), (ca * R + sa * w, sa * R - ca * w, 0)]
        Fc.append((b, b + 1, b + 2, b + 3))
    return mesh_obj(name, V, Fc)

# ------------------------------------------------------------------ camadas
layers = []   # (raiz, material, força, alfa, giro total até 45, giro extra até 120, atraso)
def layer(name, objs, spin_fast, spin_slow, delay, seed, depth):
    root = bpy.data.objects.new(name, None); link(root); root.location = scr(0, Z, depth); scr.face(root)
    m, st, al = arcane_mat(name, seed)
    for ob in objs:
        ob.parent = root; ob.data.materials.append(m)
    layers.append((root, m, st, al, spin_fast, spin_slow, delay))
    return root

R_OUT, R_MID = 1.15 * U, 0.98 * U
layer('outer', [ring_mesh('o1', R_OUT, 0.018), ring_mesh('o2', R_OUT + 0.07, 0.006), ticks('ot', R_OUT + 0.02)],
      math.radians(180), math.radians(40), 0, 0.0, -0.3)
layer('middle', [ring_mesh('m1', R_MID, 0.012), ring_mesh('m2', R_MID - 0.1, 0.005), runes('mr', R_MID - 0.05)],
      math.radians(-270), math.radians(-55), 4, 3.0, -0.35)
layer('star', [star8('st', R_MID - 0.14, 0.01), ring_mesh('s1', (R_MID - 0.14) * 0.72, 0.006)],
      math.radians(90), math.radians(25), 8, 6.0, -0.4)

def spin_at(f, fast, slow):
    """gira rápido até 30, assenta em 45 e desacelera até parar em 120"""
    if f <= 30: return fast * ease(f / 30, 'out') * 0.85
    if f <= 45: return fast * (0.85 + 0.15 * ease((f - 30) / 15, 'out'))
    return fast + slow * (1 - (1 - (f - 45) / (N - 1 - 45)) ** 2)

for root, m, st, al, fast, slow, dl in layers:
    q0 = root.rotation_euler.to_quaternion(); root.rotation_mode = 'QUATERNION'
    for f in range(0, N, 2):
        root.rotation_quaternion = q0 @ Matrix.Rotation(spin_at(f, fast, slow), 4, 'Z').to_quaternion()
        root.keyframe_insert('rotation_quaternion', frame=f)
    # invocação: escala 0 → 1 (com leve passada de 1,04)
    anim_scale(root, [(0, 0.0), (dl, 0.0), (dl + 22, 1.04), (dl + 28, 1.0), (N - 1, 1.0)])
    keys(st, [(0, 2.0), (30, 2.0), (35, 8.0), (45, 2.5), (N - 1, 2.0)])
    keys(al, [(0, 1.0), (45, 1.0), (N - 1, 0.15)])

# foto (silhueta escura onde o perfil vai aparecer) com borda que guarda o brilho
photo = disc('photo', 0.0, 0.85 * U, 128); photo.location = scr(0, Z, -0.1); scr.face(photo)
photo.data.materials.append(emit_mat('photo', (0.008, 0.012, 0.03), 1.0))
rim_m = add_mat('rim', CYAN, 0.0)
rim = disc('rim', 0.85 * U, 0.85 * U + 0.025, 128); rim.location = scr(0, Z, -0.12); scr.face(rim); rim.data.materials.append(rim_m)
keys(strength(rim_m), [(0, 0.0), (20, 0.0), (35, 6.0), (45, 2.5), (N - 1, 1.6)])

# clarão dourado-celeste no pico (quadro 35)
glow(scr, 'halo', CYAN, 6.5, 0.5, [(0, 0.0), (10, 0.05), (30, 0.12), (35, 0.22), (48, 0.1), (N - 1, 0.05)], 2.4, y=Z)
glow(scr, 'gold', GOLD, 3.6, 0.45, [(0, 0.0), (32, 0.0), (35, 0.9), (42, 0.2), (N - 1, 0.02)], 2.8, y=Z)
glow(scr, 'flash', (0.85, 0.92, 1.0), 18, -1.0, [(0, 0.0), (33, 0.0), (35, 0.12), (40, 0.03), (55, 0.0)], 2.2)
shockwave(scr, GOLD, 35, 62, s0=R_OUT * 0.9, s1=R_OUT * 4.5, strength_=4.0, minor=0.012, depth=0.25, y=Z)
shockwave(scr, CYAN, 37, 70, s0=R_OUT * 0.9, s1=R_OUT * 3.4, strength_=3.0, minor=0.008, depth=0.26, y=Z)

# 60 fagulhas ascendentes, soltas na ativação e flutuando devagar até o fim
spark_mats = [emit_mat(f'spk{i}', c, 9.0) for i, c in enumerate([GOLD, CYAN, (1.0, 0.95, 0.8)])]
for i in range(60):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.012, 0.03))
    ob = bpy.context.active_object; ob.data.materials.append(spark_mats[i % 3])
    a = rng.uniform(0, math.tau); r0 = rng.uniform(R_MID * 0.85, R_OUT * 1.05)
    x0, y0 = math.cos(a) * r0, Z + math.sin(a) * r0
    t0 = 35 + rng.uniform(0, 8); rise = rng.uniform(1.4, 3.4); sway = rng.uniform(-0.25, 0.25); dep = rng.uniform(-0.3, 0.6)
    life = rng.uniform(55, 80)
    for f in range(0, N, 2):
        t = (f - t0) / life
        if t < 0:
            sc = 0.0; p = (x0, y0)
        else:
            k = 1 - (1 - min(t, 1)) ** 2
            p = (x0 * (1 + 0.25 * k) + sway * math.sin(t * 5 + i), y0 + rise * k)
            sc = (1.0 if t < 0.7 else max(0.0, 1 - (t - 0.7) / 0.3)) * (0.7 + 0.3 * math.sin(f * 0.6 + i))
        ob.location = scr(p[0], p[1], dep); ob.scale = (sc,) * 3
        ob.keyframe_insert('location', frame=f); ob.keyframe_insert('scale', frame=f)

camera_move(cam, [(0, -0.6), (35, 0.4), (N - 1, 0.9)], shake=(35, 44, 0.05))
still_or_anim(s, OUT)
