"""
Molduras volumétricas do Nitro renderizadas no Blender (Cycles).

Uso (sem janela):
  blender -b -P scripts/nitro-blender/ring.py -- <efeito> <saida> [quadros=60] [tamanho=512] [amostras=48]
Efeitos e parâmetros: presets.py. Depois: post.py transforma os EXR nos WebP.

O loop é perfeito: o ruído é a mistura de dois "ramos" defasados de um período
inteiro (o último quadro emenda no primeiro), e o giro (spin) dá voltas inteiras.
Geometria igual à do shader do site: tela 1×1, anel do avatar com raio 0.25.
"""
import bpy, sys, math, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from presets import PRESETS

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
FX = argv[0]
P = PRESETS[FX]
OUT = argv[1] if len(argv) > 1 else '/tmp/' + FX
FRAMES = int(argv[2]) if len(argv) > 2 else 60
SIZE = int(argv[3]) if len(argv) > 3 else 512
SAMPLES = int(argv[4]) if len(argv) > 4 else 48
os.makedirs(OUT, exist_ok=True)

R = 0.25          # raio do avatar (mesmo do shader)
T = 1.0           # período do loop (unidade de tempo do ruído)

# ---------- cena limpa ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
sc.cycles.volume_step_rate = float(os.environ.get("NB_STEP", "0.15"))
sc.cycles.volume_max_steps = 1024
sc.cycles.max_bounces = 0
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = SIZE
# EXR linear e pré-multiplicado: o fogo é luz somada; o post.py decide o tom e o alfa
sc.render.image_settings.file_format = 'OPEN_EXR'
sc.render.image_settings.color_mode = 'RGBA'
sc.render.image_settings.color_depth = '16'
sc.render.image_settings.exr_codec = 'ZIP'
sc.world = bpy.data.worlds.new('W')
sc.world.color = (0, 0, 0)

cam_data = bpy.data.cameras.new('C')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 1.0
cam = bpy.data.objects.new('C', cam_data)
cam.location = (0, 0, 3)
sc.collection.objects.link(cam)
sc.camera = cam

# domínio do volume: placa fina cobrindo a tela
bpy.ops.mesh.primitive_cube_add(size=1)
dom = bpy.context.active_object
dom.scale = (1.0, 1.0, 0.16)

# ---------- material ----------
mat = bpy.data.materials.new(FX)
mat.use_nodes = True
nt = mat.node_tree
nt.nodes.clear()
N, L = nt.nodes, nt.links
_x = [0]
def node(kind, **props):
    n = N.new(kind)
    n.location = (_x[0], 0); _x[0] += 180
    for k, v in props.items():
        setattr(n, k, v)
    return n
def math_(op, a, b=None, c=None, clamp=False):
    n = node('ShaderNodeMath', operation=op, use_clamp=clamp)
    for i, v in enumerate((a, b, c)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: L.new(v, n.inputs[i])
    return n.outputs[0]
def value(v):
    n = node('ShaderNodeValue'); n.outputs[0].default_value = v; return n

co = node('ShaderNodeTexCoord').outputs['Object']
sep = node('ShaderNodeSeparateXYZ'); L.new(co, sep.inputs[0])
x, y, z = sep.outputs[0], sep.outputs[1], sep.outputs[2]
r = math_('SQRT', math_('ADD', math_('MULTIPLY', x, x), math_('MULTIPLY', y, y)))
rs = math_('MAXIMUM', r, 1e-4)
ux, uy = math_('DIVIDE', x, rs), math_('DIVIDE', y, rs)
d = math_('SUBTRACT', r, R)                       # distância para fora do anel

tnode = value(0.0); t = tnode.outputs[0]           # tempo 0..T (definido por quadro)
a = math_('DIVIDE', t, T)                          # peso do segundo ramo

def rotated(tt, extra=0.0):
    """Direção no anel girada pelo tempo (spin, voltas inteiras) e pela espiral (twist)."""
    ang = math_('ADD', math_('MULTIPLY', tt, 2 * math.pi * P['spin'] / T), math_('MULTIPLY', d, P['twist']))
    if extra: ang = math_('ADD', ang, extra)
    c, s_ = math_('COSINE', ang), math_('SINE', ang)
    rx = math_('SUBTRACT', math_('MULTIPLY', ux, c), math_('MULTIPLY', uy, s_))
    ry = math_('ADD', math_('MULTIPLY', ux, s_), math_('MULTIPLY', uy, c))
    return rx, ry

def branch(shift):
    """Ruído do efeito no tempo t - shift. Coordenadas: (direção no anel, distância - tempo)."""
    tt = math_('SUBTRACT', t, shift)
    k = P['k']
    rx, ry = rotated(tt)
    qx = math_('MULTIPLY', rx, k)
    qy = math_('MULTIPLY', ry, k)
    qz = math_('SUBTRACT', math_('MULTIPLY', d, P['radial']), math_('MULTIPLY', tt, P['speed']))
    comb = node('ShaderNodeCombineXYZ')
    L.new(qx, comb.inputs[0]); L.new(qy, comb.inputs[1]); L.new(qz, comb.inputs[2])
    w = math_('ADD', math_('MULTIPLY', tt, P['evol']), math_('MULTIPLY', z, 3.0))
    nz = node('ShaderNodeTexNoise', noise_dimensions='4D')
    nz.inputs['Scale'].default_value = 1.0
    nz.inputs['Detail'].default_value = P['detail']
    nz.inputs['Roughness'].default_value = P['rough']
    nz.inputs['Distortion'].default_value = P['distortion']
    L.new(comb.outputs[0], nz.inputs['Vector']); L.new(w, nz.inputs['W'])
    if not P.get('cells'):
        return nz.outputs['Fac'], None
    # células (Voronoi 4D): placas de crosta / estilhaços, com rachaduras nas bordas
    vo = node('ShaderNodeTexVoronoi', voronoi_dimensions='4D', feature='DISTANCE_TO_EDGE')
    vo.inputs['Scale'].default_value = P['cells']
    vv = node('ShaderNodeVectorMath', operation='SCALE')
    L.new(comb.outputs[0], vv.inputs[0]); vv.inputs['Scale'].default_value = 1.0 / P['k']
    L.new(vv.outputs['Vector'], vo.inputs['Vector'])
    L.new(math_('MULTIPLY', tt, P.get('cell_evol', 0.3)), vo.inputs['W'])
    crack = math_('POWER', math_('MAXIMUM', math_('SUBTRACT', 1.0, math_('DIVIDE', vo.outputs['Distance'], P['crack_w'])), 0.0), 2.0)
    return nz.outputs['Fac'], crack

(n0, c0), (n1, c1) = branch(0.0), branch(T)
def lerp_(u, v):
    return math_('ADD', math_('MULTIPLY', u, math_('SUBTRACT', 1.0, a)), math_('MULTIPLY', v, a))
mix = lerp_(n0, n1)
crack = lerp_(c0, c1) if c0 is not None else None
# a mistura achata o contraste no meio do loop: compensa pela variância
norm = math_('SQRT', math_('ADD', math_('MULTIPLY', math_('SUBTRACT', 1.0, a), math_('SUBTRACT', 1.0, a)), math_('MULTIPLY', a, a)))
n = math_('ADD', math_('DIVIDE', math_('SUBTRACT', mix, 0.5), norm), 0.5)
if P.get('ridge'):
    # filamentos: o ruído vira cristas finas (plasma, raios)
    n = math_('POWER', math_('MAXIMUM', math_('SUBTRACT', 1.0, math_('MULTIPLY', math_('ABSOLUTE', math_('SUBTRACT', n, 0.5)), P['ridge'])), 0.0), 2.0)

# altura das chamas: mais altas no topo (como uma fogueira)
up = math_('MAXIMUM', uy, 0.0)
H = math_('ADD', P['H0'], math_('MULTIPLY', math_('POWER', up, 1.5), P['Htop']))
if P.get('Hbot'):
    # mais comprido embaixo (tentáculos pendurados)
    H = math_('ADD', H, math_('MULTIPLY', math_('POWER', math_('MAXIMUM', math_('MULTIPLY', uy, -1.0), 0.0), 2.0), P['Hbot']))
if P.get('pulse'):
    # respiração: a altura pulsa uma vez por loop (fecha perfeito)
    H = math_('MULTIPLY', H, math_('ADD', 1.0, math_('MULTIPLY', math_('SINE', math_('MULTIPLY', t, 2 * math.pi / T)), P['pulse'])))
h = math_('DIVIDE', d, H)                          # 0 no anel, 1 na ponta média
# chama = quanto o ruído "empurra" além da altura
flame = math_('SUBTRACT', math_('ADD', math_('SUBTRACT', 1.0, h), math_('MULTIPLY', math_('SUBTRACT', n, 0.5), P['contrast'])), 0.22)
flame = math_('MINIMUM', math_('MAXIMUM', math_('MULTIPLY', flame, P['sharp']), 0.0), 1.6)
# borda interna nítida (não cobre o rosto) e base mais densa colada no avatar
inner = math_('SMOOTH_MIN', 1.0, math_('MULTIPLY', math_('MAXIMUM', math_('ADD', d, 0.004), 0.0), 160.0), 0.2)
base = math_('MULTIPLY', math_('EXPONENT', math_('MULTIPLY', math_('MAXIMUM', d, 0.0), -260.0)), P['rim'])
heat = math_('MULTIPLY', math_('MAXIMUM', math_('SUBTRACT', math_('ADD', flame, base), P['cut']), 0.0), inner)  # corta os fiapos fracos
# espessura em z (volume arredondado)
zf = math_('MAXIMUM', math_('SUBTRACT', 1.0, math_('MULTIPLY', math_('MULTIPLY', z, z), 120.0)), 0.0)
heat = math_('MULTIPLY', heat, zf)
light = heat
if crack is not None:
    # placas apagadas (body) e rachaduras acesas (crack): a densidade continua a mesma
    light = math_('MULTIPLY', heat, math_('ADD', P['body'], math_('MULTIPLY', crack, P['crack'])))

ramp = node('ShaderNodeValToRGB')
cr = ramp.color_ramp
cr.interpolation = 'LINEAR'
stops = [(p, (*c, 1)) for p, c in P['stops']]
cr.elements[0].position, cr.elements[0].color = stops[0]
cr.elements[1].position, cr.elements[1].color = stops[-1]
for p, c in stops[1:-1]:
    e = cr.elements.new(p); e.color = c
L.new(math_('MINIMUM', math_('MAXIMUM', math_('SUBTRACT', math_('MULTIPLY', light, 0.55), math_('MULTIPLY', h, 0.25)), 0.0), 1.0), ramp.inputs[0])

color = ramp.outputs[0]
if P.get('hue'):
    # segunda cor por região do anel (ruído lento que gira junto), multiplicada pelo calor
    hr = node('ShaderNodeValToRGB'); hc = hr.color_ramp; hc.interpolation = 'B_SPLINE'
    hs = [(p, (*c, 1)) for p, c in P['hue_stops']]
    hc.elements[0].position, hc.elements[0].color = hs[0]
    hc.elements[1].position, hc.elements[1].color = hs[-1]
    for p, c in hs[1:-1]:
        e = hc.elements.new(p); e.color = c
    rx, ry = rotated(t)
    hcomb = node('ShaderNodeCombineXYZ')
    L.new(math_('MULTIPLY', rx, 1.4), hcomb.inputs[0]); L.new(math_('MULTIPLY', ry, 1.4), hcomb.inputs[1]); L.new(math_('MULTIPLY', d, 3.0), hcomb.inputs[2])
    hn = node('ShaderNodeTexNoise', noise_dimensions='3D'); hn.inputs['Scale'].default_value = 1.0; hn.inputs['Detail'].default_value = 1.0
    L.new(hcomb.outputs[0], hn.inputs['Vector'])
    L.new(math_('MULTIPLY_ADD', hn.outputs['Fac'], 4.5, -1.75), hr.inputs[0])  # ruído ~0.5±0.12 → 0..1
    lum = node('ShaderNodeRGBToBW'); L.new(color, lum.inputs[0])
    gray = node('ShaderNodeCombineColor'); [L.new(lum.outputs[0], gray.inputs[i]) for i in range(3)]
    mul = node('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    ins = [s for s in mul.inputs if s.type == 'RGBA']
    mul.inputs[0].default_value = 1.0
    L.new(hr.outputs[0], ins[0]); L.new(gray.outputs[0], ins[1])
    boost = node('ShaderNodeMix', data_type='RGBA', blend_type='MIX')
    ins2 = [s for s in boost.inputs if s.type == 'RGBA']
    boost.inputs[0].default_value = P['hue']
    L.new(color, ins2[0]); L.new([o for o in mul.outputs if o.type == 'RGBA'][0], ins2[1])
    color = [o for o in boost.outputs if o.type == 'RGBA'][0]

vol = node('ShaderNodeVolumePrincipled')
vol.inputs['Color'].default_value = (*P['scatter'], 1)
vol.inputs['Absorption Color'].default_value = (0.0, 0.0, 0.0, 1)
L.new(math_('MULTIPLY', heat, P['density']), vol.inputs['Density'])
L.new(color, vol.inputs['Emission Color'])
L.new(math_('MULTIPLY', math_('POWER', light, P['emit_pow']), P['emit']), vol.inputs['Emission Strength'])
out = node('ShaderNodeOutputMaterial')
L.new(vol.outputs[0], out.inputs['Volume'])
dom.data.materials.append(mat)

# ---------- render do loop ----------
for i in range(FRAMES):
    tnode.outputs[0].default_value = T * i / FRAMES
    sc.render.filepath = os.path.join(OUT, f'{i:04d}.exr')
    bpy.ops.render.render(write_still=True)
    print('quadro', i + 1, '/', FRAMES, flush=True)
