"""
Grimório Vivo & Páginas Encantadas (Letras / alta fantasia, épica) — 4,0 s (120 quadros).
Oito páginas de pergaminho com runas douradas sobem em hélice ao redor da foto, passando
na frente e atrás dela, abrem o voo e se desfazem numa poeira de ouro.

 1–50  Invocação: as páginas entram por baixo e sobem em hélice (Empty central gira 360°),
       ondulando como papel ao vento (Wave + SimpleDeform).
50–80  Expansão: o raio cresce, as páginas viram de lado (edge-on) e desaceleram.
80–120 Dissipação: as páginas encolhem a zero enquanto 50 partículas douradas flutuam.
"""
import bpy, math, random, sys, os
from mathutils import Vector, Quaternion
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 120
s = reset(OUT, W, H, FPS, N, bloom=(0.8, 0.1, 6.0))
rng = random.Random(1450)
cam = camera((0, -12, 0), (0, 0, 0), lens=48 if PORTRAIT else 46, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
U = 1.55
R = 0.85 * U

PARCH = (0.913, 0.791, 0.578)            # #F5E6C8 (linear)
AMBER = (0.913, 0.342, 0.003)             # #F59E0B (linear)
GOLD = (1.0, 0.78, 0.32)

backdrop(scr, 10, [(0, (0.06, 0.03, 0.012)), (0.5, (0.014, 0.007, 0.006)), (1, (0.002, 0.001, 0.002))], size=15,
         keys_=[(0, 0.5), (40, 1.0), (80, 1.1), (N - 1, 0.8)])
starfield(scr, 70, depth=(6, 9.5), spread=13, colors=((1.0, 0.85, 0.55), (1.0, 0.95, 0.8)), size=(0.006, 0.014), strength_=1.4, seed=8)

# luzes para o Principled: chave quente na frente, recorte âmbar atrás
def area(name, loc, energy, color, size=6):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.color = color; ld.size = size
    ob = bpy.data.objects.new(name, ld); link(ob); ob.location = loc
    ob.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return ld
key_l = area('key', (2.5, -7, 3.5), 380, (1.0, 0.9, 0.75))
rim_l = area('rim', (-1.5, 5, 2.0), 900, (1.0, 0.62, 0.2))
fill = area('fill', (-5, -4, -2), 250, (0.6, 0.55, 0.9))

# ------------------------------------------------------------------ pergaminho com runas
def parchment():
    m = bpy.data.materials.new('parchment'); m.use_nodes = True; nt = m.node_tree; L = nt.links.new
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.9
    b.inputs['Subsurface Weight'].default_value = 0.3
    b.inputs['Subsurface Radius'].default_value = (0.4, 0.25, 0.12)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    # manchas de envelhecimento
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5; nz.inputs['Detail'].default_value = 6
    L(tc.outputs['UV'], nz.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
    el[0].position, el[0].color = 0.3, (0.62, 0.45, 0.25, 1); el[1].position, el[1].color = 0.7, (*PARCH, 1)
    L(nz.outputs['Fac'], cr.inputs[0])
    # borda queimada (escurece perto das margens da UV)
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L(tc.outputs['UV'], sep.inputs[0])
    def edge(sock):
        a = nt.nodes.new('ShaderNodeMath'); a.operation = 'PINGPONG'; a.inputs[1].default_value = 0.5; L(sock, a.inputs[0])
        return a.outputs[0]
    mn = nt.nodes.new('ShaderNodeMath'); mn.operation = 'MINIMUM'; L(edge(sep.outputs['X']), mn.inputs[0]); L(edge(sep.outputs['Y']), mn.inputs[1])
    eb = nt.nodes.new('ShaderNodeMapRange'); eb.inputs['From Min'].default_value = 0.0; eb.inputs['From Max'].default_value = 0.07
    eb.inputs['To Min'].default_value = 0.35; L(mn.outputs[0], eb.inputs['Value'])
    mul = nt.nodes.new('ShaderNodeMixRGB'); mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1.0
    L(cr.outputs[0], mul.inputs[1]); L(eb.outputs[0], mul.inputs[2]); L(mul.outputs[0], b.inputs['Base Color'])
    # runas: linhas de texto por Wave Texture (faixas finas com distorção), só na área útil da página
    mp = nt.nodes.new('ShaderNodeMapping'); L(tc.outputs['UV'], mp.inputs[0]); mp.inputs['Rotation'].default_value = (0, 0, math.pi / 2)
    wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.inputs['Scale'].default_value = 7
    wv.inputs['Distortion'].default_value = 3.5; wv.inputs['Detail'].default_value = 3; wv.inputs['Detail Scale'].default_value = 6
    L(mp.outputs[0], wv.inputs['Vector'])
    ln = nt.nodes.new('ShaderNodeValToRGB'); e = ln.color_ramp.elements
    e[0].position, e[0].color = 0.78, (0, 0, 0, 1); e[1].position, e[1].color = 0.93, (1, 1, 1, 1)
    L(wv.outputs['Fac'], ln.inputs[0])
    glyph = nt.nodes.new('ShaderNodeTexVoronoi'); glyph.inputs['Scale'].default_value = 26; L(tc.outputs['UV'], glyph.inputs['Vector'])
    gm = nt.nodes.new('ShaderNodeMath'); gm.operation = 'GREATER_THAN'; gm.inputs[1].default_value = 0.35; L(glyph.outputs['Distance'], gm.inputs[0])
    margin = nt.nodes.new('ShaderNodeMapRange'); margin.inputs['From Min'].default_value = 0.1; margin.inputs['From Max'].default_value = 0.13
    L(mn.outputs[0], margin.inputs['Value'])
    m1 = nt.nodes.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; L(ln.outputs[0], m1.inputs[0]); L(gm.outputs[0], m1.inputs[1])
    m2 = nt.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; L(m1.outputs[0], m2.inputs[0]); L(margin.outputs[0], m2.inputs[1])
    st = nt.nodes.new('ShaderNodeValue'); st.name = 'rune'
    m3 = nt.nodes.new('ShaderNodeMath'); m3.operation = 'MULTIPLY'; L(m2.outputs[0], m3.inputs[0]); L(st.outputs[0], m3.inputs[1])
    b.inputs['Emission Color'].default_value = (*AMBER, 1); L(m3.outputs[0], b.inputs['Emission Strength'])
    # as runas também escurecem o pergaminho (tinta)
    ink = nt.nodes.new('ShaderNodeMixRGB'); ink.inputs[2].default_value = (0.25, 0.12, 0.03, 1)
    L(m2.outputs[0], ink.inputs[0]); L(mul.outputs[0], ink.inputs[1]); L(ink.outputs[0], b.inputs['Base Color'])
    m.shadow_method = 'NONE'
    return m, st.outputs[0]

pmat, rune = parchment()
keys(rune, [(0, 0.0), (12, 2.2), (45, 2.2), (55, 4.0), (80, 2.6), (N - 1, 1.6)])

def page_mesh(name, w=0.72, h=0.96, nx=12, ny=16):
    V, F, UV = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            V.append(((i / nx - 0.5) * w, (j / ny - 0.5) * h, 0))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i; F.append((a, a + 1, a + nx + 2, a + nx + 1))
    ob = mesh_obj(name, V, F)
    uv = ob.data.uv_layers.new()
    for poly in ob.data.polygons:
        for li in poly.loop_indices:
            vi = ob.data.loops[li].vertex_index; uv.data[li].uv = (V[vi][0] / w + 0.5, V[vi][1] / h + 0.5)
    ob.data.materials.append(pmat)
    return ob

# ------------------------------------------------------------------ hélice
hub = bpy.data.objects.new('hub', None); link(hub)
hub.rotation_mode = 'XYZ'
def hub_angle(f):
    if f <= 50: return math.tau * ease(f / 50, 'out')
    if f <= 80: return math.tau + math.radians(55) * (1 - (1 - (f - 50) / 30) ** 2)
    return math.tau + math.radians(55) + math.radians(12) * ((f - 80) / 40)
for f in range(0, N, 2):
    hub.rotation_euler = (0, 0, hub_angle(f)); hub.keyframe_insert('rotation_euler', frame=f)

NP = 8
for i in range(NP):
    pg = page_mesh(f'page{i}'); pg.parent = hub; pg.rotation_mode = 'QUATERNION'
    sd = pg.modifiers.new('bend', 'SIMPLE_DEFORM'); sd.deform_method = 'BEND'; sd.deform_axis = 'Y'
    sd.angle = math.radians(rng.uniform(55, 85)) * (1 if i % 2 else -1)
    wv = pg.modifiers.new('wave', 'WAVE'); wv.use_x = True; wv.use_y = False; wv.height = 0.035; wv.width = 0.22
    wv.narrowness = 1.2; wv.speed = 0.06 + 0.02 * (i % 3); wv.time_offset = -i * 7
    th = i / NP * math.tau; z_end = (i - (NP - 1) / 2) * 0.3; lean = rng.uniform(-0.25, 0.25)
    t_in = i * 3.0
    for f in range(0, N, 2):
        # posição na hélice (local ao hub): sobe de baixo e assenta na sua altura
        k = ease(max(0, min(1, (f - t_in) / 40)), 'out')
        r = R * 1.5 + (R * 0.85 * ease(max(0, min(1, (f - 50) / 30))) if f > 50 else 0)
        z = -3.4 + (z_end + 3.4) * k
        z += 0.05 * math.sin(f * 0.12 + i)
        dth = -1.4 * (1 - k)                    # entra um pouco atrás na volta (efeito de espiral)
        a = th + dth
        pg.location = (math.cos(a) * r, math.sin(a) * r, z)
        # orientação: face para fora; em 50–80 vira de lado (edge-on)
        radial = Vector((math.cos(a), math.sin(a), 0))
        q = radial.to_track_quat('Z', 'Y')
        phi = math.radians(80) * ease(max(0, min(1, (f - 50) / 30)))
        q = q @ Quaternion((0, 1, 0), phi) @ Quaternion((1, 0, 0), lean) @ Quaternion((0, 0, 1), 0.15 * math.sin(f * 0.08 + i))
        pg.rotation_quaternion = q
        sc_in = ease(max(0, min(1, (f - t_in) / 10)), 'out')
        sc_out = 1 - ease(max(0, min(1, (f - 80 - i * 2.5) / 18)), 'in')
        sc = sc_in * sc_out
        pg.scale = (sc,) * 3
        for p in ('location', 'rotation_quaternion', 'scale'): pg.keyframe_insert(p, frame=f)

# foto (silhueta escura) e aro dourado
photo = disc('photo', 0.0, R, 128); photo.location = scr(0, 0, 0); scr.face(photo)
photo.data.materials.append(emit_mat('photo', (0.012, 0.008, 0.005), 1.0))
rim_m = add_mat('rimgold', GOLD, 0.0)
rim = disc('rimg', R, R + 0.024, 128); rim.location = scr(0, 0, -0.02); scr.face(rim); rim.data.materials.append(rim_m)
keys(strength(rim_m), [(0, 0.0), (25, 2.0), (55, 4.5), (80, 2.4), (N - 1, 1.6)])

glow(scr, 'warm', AMBER, 6.0, 0.8, [(0, 0.0), (30, 0.14), (55, 0.28), (80, 0.18), (N - 1, 0.08)], 2.4)

# 50 partículas douradas (poeira de ouro), sobem devagar; ficam mais vivas no fim
mote_m = [emit_mat(f'mote{i}', c, 8.0) for i, c in enumerate([GOLD, AMBER, (1.0, 0.92, 0.7)])]
for i in range(50):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.012, 0.028))
    ob = bpy.context.active_object; ob.data.materials.append(mote_m[i % 3])
    a = rng.uniform(0, math.tau); r0 = rng.uniform(R * 1.0, R * 2.3); y0 = rng.uniform(-2.0, 1.2); dp = rng.uniform(-1.2, 1.0)
    t0 = rng.uniform(5, 60) if i < 30 else rng.uniform(75, 92); ph = rng.uniform(0, math.tau)
    for f in range(0, N, 2):
        t = max(0.0, (f - t0) / (N - t0))
        x = math.cos(a) * r0 + 0.18 * math.sin(f * 0.07 + ph)
        y = y0 + 1.4 * t + 0.1 * math.sin(f * 0.11 + ph)
        ob.location = scr(x, y, dp)
        sc = 0.0 if f < t0 else min(1, (f - t0) / 8) * (0.65 + 0.35 * math.sin(f * 0.5 + ph))
        ob.scale = (sc,) * 3; ob.keyframe_insert('location', frame=f); ob.keyframe_insert('scale', frame=f)

camera_move(cam, [(0, -0.5), (50, 0.2), (N - 1, 0.7)])
still_or_anim(s, OUT)
