"""
Chama Espectral & Fumaça Sombria (Sombras / dark fantasy, épica) — 4,0 s (120 quadros).
Uma chama fantasma — miolo quase preto, bordas violeta e verde-água — sobe em volta da foto,
cresce e gira com a fumaça num redemoinho, e se apaga em fiapos.

 1–45  Ignição: a textura da chama escoa para cima (+Z) e a máscara sobe da base.
45–85  Expansão: escala 1 → 1,15 e a fumaça entra em vórtice (força 1,5).
85–120 Dissipação: densidade e alfa caem a zero; sobram fiapos e brasas frias.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 120
s = reset(OUT, W, H, FPS, N, bloom=(0.7, 0.1, 6.0))
rng = random.Random(666)
cam = camera((0, -12, 0), (0, 0, 0), lens=48 if PORTRAIT else 46, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
U = 1.55
R = 0.85 * U                     # raio da foto

INK = (0.035, 0.035, 0.043)      # #09090B
VIO, TEAL = (0.258, 0.107, 0.922), (0.026, 0.658, 0.521)   # #8B5CF6, #2DD4BF (linear)

backdrop(scr, 10, [(0, (0.025, 0.012, 0.05)), (0.5, (0.006, 0.004, 0.014)), (1, (0.0, 0.0, 0.003))], size=15,
         keys_=[(0, 0.5), (45, 1.0), (85, 1.1), (N - 1, 0.7)])

# ------------------------------------------------------------------ chama (grade 64×64 deslocada)
def flame_mat(name, seed, rise, density_keys, alpha_keys, scale=2.6):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    L = nt.links.new; NN = nt.nodes.new
    o = NN('ShaderNodeOutputMaterial'); em = NN('ShaderNodeEmission'); tr = NN('ShaderNodeBsdfTransparent')
    tc = NN('ShaderNodeTexCoord'); sep = NN('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'], sep.inputs[0])
    # coordenadas que escoam para cima: (x, y − fluxo) com 4D W para o ruído mudar de forma
    flow = NN('ShaderNodeValue'); keys(flow.outputs[0], rise)
    yy = NN('ShaderNodeMath'); yy.operation = 'SUBTRACT'; L(sep.outputs['Y'], yy.inputs[0]); L(flow.outputs[0], yy.inputs[1])
    xx = NN('ShaderNodeMath'); xx.operation = 'MULTIPLY'; xx.inputs[1].default_value = 1.35; L(sep.outputs['X'], xx.inputs[0])
    cmb = NN('ShaderNodeCombineXYZ'); L(xx.outputs[0], cmb.inputs[0]); L(yy.outputs[0], cmb.inputs[1])
    nz = NN('ShaderNodeTexNoise'); nz.noise_dimensions = '4D'; nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = 8; nz.inputs['Roughness'].default_value = 0.6; nz.inputs['Distortion'].default_value = 0.6
    keys(nz.inputs['W'], [(0, seed), (N - 1, seed + 3.2)]); L(cmb.outputs[0], nz.inputs['Vector'])
    # máscara: anel em volta da foto, mais alto em cima (a chama sobe), corta a base aos poucos
    ln = NN('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L(tc.outputs['Object'], ln.inputs[0])
    up = NN('ShaderNodeMath'); up.operation = 'MAXIMUM'; up.inputs[1].default_value = 0.0; L(sep.outputs['Y'], up.inputs[0])
    upk = NN('ShaderNodeMath'); upk.operation = 'MULTIPLY'; upk.inputs[1].default_value = 0.4; L(up.outputs[0], upk.inputs[0])
    d = NN('ShaderNodeMath'); d.operation = 'SUBTRACT'; L(ln.outputs['Value'], d.inputs[0]); L(upk.outputs[0], d.inputs[1])
    out_ = NN('ShaderNodeMapRange'); out_.inputs['From Min'].default_value = R * 0.95; out_.inputs['From Max'].default_value = R * 1.6
    out_.inputs['To Min'].default_value = 1.0; out_.inputs['To Max'].default_value = 0.0; L(d.outputs[0], out_.inputs['Value'])
    inn = NN('ShaderNodeMapRange'); inn.inputs['From Min'].default_value = R * 0.5; inn.inputs['From Max'].default_value = R * 0.75
    L(ln.outputs['Value'], inn.inputs['Value'])
    prof = NN('ShaderNodeMath'); prof.operation = 'MULTIPLY'; L(out_.outputs[0], prof.inputs[0]); L(inn.outputs[0], prof.inputs[1])
    # densidade = ruído × perfil × densidade global (animada)
    v = NN('ShaderNodeMath'); v.operation = 'MULTIPLY'; L(nz.outputs['Fac'], v.inputs[0]); L(prof.outputs[0], v.inputs[1])
    dens = NN('ShaderNodeValue'); keys(dens.outputs[0], density_keys)
    v2 = NN('ShaderNodeMath'); v2.operation = 'MULTIPLY'; L(v.outputs[0], v2.inputs[0]); L(dens.outputs[0], v2.inputs[1])
    # rampa: nada → borda verde-água → violeta → miolo tinta (#09090B)
    cr = NN('ShaderNodeValToRGB'); el = cr.color_ramp.elements
    el[0].position, el[0].color = 0.14, (*TEAL, 0.0); el[1].position, el[1].color = 0.42, (*INK, 1.0)
    e = el.new(0.19); e.color = (*TEAL, 1.0)
    e = el.new(0.25); e.color = (*VIO, 1.0)
    e = el.new(0.32); e.color = (0.12, 0.06, 0.22, 1.0)
    L(v2.outputs[0], cr.inputs[0])
    # brilho: forte nas bordas (cor clara), quase nulo no miolo escuro
    bw = NN('ShaderNodeRGBToBW'); L(cr.outputs[0], bw.inputs[0])
    gk = NN('ShaderNodeMath'); gk.operation = 'MULTIPLY'; gk.inputs[1].default_value = 3.2; L(bw.outputs[0], gk.inputs[0])
    L(cr.outputs[0], em.inputs['Color'])
    al = NN('ShaderNodeValue'); keys(al.outputs[0], alpha_keys)
    am = NN('ShaderNodeMath'); am.operation = 'MULTIPLY'; am.use_clamp = True; L(cr.outputs['Alpha'], am.inputs[0]); L(al.outputs[0], am.inputs[1])
    gs = NN('ShaderNodeMath'); gs.operation = 'MULTIPLY'; L(gk.outputs[0], gs.inputs[0]); L(al.outputs[0], gs.inputs[1]); L(gs.outputs[0], em.inputs['Strength'])
    mx = NN('ShaderNodeMixShader'); L(am.outputs[0], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'; m.show_transparent_back = True
    return m

def grid(name, size, n=64):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=n, y_subdivisions=n, size=size)
    ob = bpy.context.active_object; ob.name = name; return ob

flame_root = bpy.data.objects.new('flame_root', None); link(flame_root); flame_root.location = scr(0, 0, 0); scr.face(flame_root)
tex_drv = bpy.data.objects.new('tex_drv', None); link(tex_drv)
anim_loc(tex_drv, [(0, (0, 0, 0)), (N - 1, (0, 0, 6.0))])        # a textura de deslocamento sobe (+Z)
tx = bpy.data.textures.new('clouds', 'CLOUDS'); tx.noise_scale = 0.6; tx.noise_depth = 2
tv = bpy.data.textures.new('vor', 'VORONOI'); tv.noise_scale = 0.9

dens = [(0, 0.0), (6, 0.55), (45, 1.0), (85, 1.0), (N - 1, 0.45)]
alph = [(0, 1.0), (85, 1.0), (102, 0.35), (N - 1, 0.0)]
for i, (sc, dp, seed, rate, tex) in enumerate([(1.0, 0.1, 0.0, 4.2, tx), (0.92, -0.15, 5.0, 5.4, tv), (1.08, 0.3, 9.0, 3.4, tx)]):
    g = grid(f'flame{i}', 2 * R * 2.4)
    g.parent = flame_root; g.location = (0, 0, dp); g.scale = (sc,) * 3
    md = g.modifiers.new('disp', 'DISPLACE'); md.texture = tex; md.texture_coords = 'OBJECT'; md.texture_coords_object = tex_drv
    md.direction = 'Y'; md.strength = 0.22; md.mid_level = 0.5
    g.data.materials.append(flame_mat(f'fm{i}', seed, [(0, 0.0), (N - 1, rate)],
                                      [(f, v * (1 - 0.12 * i)) for f, v in dens], alph, scale=2.4 + 0.5 * i))
# expansão 1 → 1,15 (45–85) com um leve giro do conjunto
anim_scale(flame_root, [(0, 0.92), (45, 1.0), (85, 1.15), (N - 1, 1.18)])

# foto (silhueta escura) e aro frio
photo = disc('photo', 0.0, R, 128); photo.location = scr(0, 0, -0.5); scr.face(photo)
photo.data.materials.append(emit_mat('photo', (0.006, 0.005, 0.012), 1.0))
rim_m = add_mat('rim', TEAL, 0.0)
rim = disc('rim', R, R + 0.022, 128); rim.location = scr(0, 0, -0.55); scr.face(rim); rim.data.materials.append(rim_m)
keys(strength(rim_m), [(0, 0.0), (20, 2.5), (45, 4.0), (85, 3.0), (N - 1, 0.0)])

# ------------------------------------------------------------------ fumaça sombria em vórtice
smoke_mats = []
for i, (c, add) in enumerate([((0.05, 0.03, 0.09), False), ((0.09, 0.05, 0.16), False), (VIO, True), (TEAL, True)]):
    m, g = billboard_mat(f'smoke{i}', c, noise={'scale': 2.2, 'detail': 6, 'w': [(0, i * 2.0), (N - 1, i * 2.0 + 2.4)], 'lo': 0.4, 'hi': 0.72},
                         strength_=(0.9 if not add else 0.35), additive=add)
    smoke_mats.append((m, g, add))
    keys(g.inputs[1], [(0, 0.0), (10, (0.9 if not add else 0.35)), (85, (0.9 if not add else 0.35)), (N - 1, 0.0)])

VORTEX = 1.5
for i in range(34):
    m, g, add = smoke_mats[i % 4]
    ob = card(scr, f'puff{i}', m, 0, 0, 0, 1.0)
    a0 = rng.uniform(0, math.tau); r0 = rng.uniform(R * 1.05, R * 1.7); y0 = rng.uniform(-R * 1.1, -R * 0.2)
    size = rng.uniform(0.55, 1.15) * (0.7 if add else 1.0); dp = rng.uniform(-0.6, 0.9); t_off = rng.uniform(0, 1)
    for f in range(0, N, 2):
        t = f / (N - 1)
        # antes de 45 sobe devagar; de 45 a 85 entra no vórtice (velocidade angular VORTEX); depois espalha
        w = 0.6 + (VORTEX * 2.2 if f >= 45 else 0.0) * ease(min(1, (f - 45) / 20)) if f >= 45 else 0.6
        ang = a0 + w * t * 2.0 + (VORTEX * ease(max(0, min(1, (f - 45) / 40))) * 2.4 if f >= 45 else 0)
        rr = r0 * (1 - 0.18 * ease(max(0, min(1, (f - 45) / 40)))) * (1 + 0.35 * max(0, (f - 85) / 35))
        yv = y0 + (t + t_off * 0.2) * 3.2
        ob.location = scr(math.cos(ang) * rr, yv + math.sin(ang) * rr * 0.35, dp)
        sc = size * (0.6 + 0.6 * t) * min(1, f / 12 + 0.05)
        ob.scale = (sc, sc, 1); ob.keyframe_insert('location', frame=f); ob.keyframe_insert('scale', frame=f)
        ob.rotation_euler = flame_root.rotation_euler.copy(); ob.rotation_euler.rotate_axis('Z', ang * 0.5)
        ob.keyframe_insert('rotation_euler', frame=f)

# brasas frias: sobem do anel, verdes e violetas
ember_m = [emit_mat(f'emb{i}', c, 10.0) for i, c in enumerate([TEAL, VIO, (0.8, 0.95, 1.0)])]
for i in range(46):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.01, 0.024))
    ob = bpy.context.active_object; ob.data.materials.append(ember_m[i % 3])
    a = rng.uniform(0, math.tau); r0 = rng.uniform(R * 1.0, R * 1.5); t0 = rng.uniform(4, 90); life = rng.uniform(26, 45)
    sw = rng.uniform(-0.4, 0.4); dp = rng.uniform(-0.5, 0.5)
    for f in range(0, N, 2):
        t = (f - t0) / life
        k = max(0.0, min(1.0, t))
        ob.location = scr(math.cos(a) * r0 + sw * math.sin(k * 6 + i), math.sin(a) * r0 * 0.8 + 2.6 * k, dp)
        sc = 0.0 if t < 0 or t > 1 else (1 - t) ** 0.5
        ob.scale = (sc,) * 3; ob.keyframe_insert('location', frame=f); ob.keyframe_insert('scale', frame=f)

glow(scr, 'aura_v', VIO, 7.0, 1.0, [(0, 0.0), (45, 0.25), (85, 0.32), (N - 1, 0.0)], 2.4, y=0.6)
glow(scr, 'aura_t', TEAL, 4.4, 0.9, [(0, 0.0), (30, 0.18), (85, 0.22), (N - 1, 0.0)], 2.8)

camera_move(cam, [(0, -0.4), (60, 0.3), (N - 1, 0.8)])
still_or_anim(s, OUT)
