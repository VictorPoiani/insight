"""
Banners animados do perfil (Insight Nitro) renderizados no Blender (Cycles).

Uso (sem janela):
  blender -b -P scripts/nitro-blender/banner.py -- <banner> <saida> [quadros=72] [largura=1200] [amostras=8]
Depois: banner_post.py junta os EXR num MP4 em loop e num pôster WebP.

Cada banner é luz pura num plano 3:1 (emissão), feita de ruído 4D. O loop é perfeito
pelo mesmo truque das molduras: dois "ramos" do ruído defasados de um período inteiro,
misturados ao longo do loop (o último quadro emenda no primeiro).
"""
import bpy, sys, math, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from banner_presets import BANNERS

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
NAME = argv[0]
P = BANNERS[NAME]
OUT = argv[1] if len(argv) > 1 else '/tmp/banner-' + NAME
FRAMES = int(argv[2]) if len(argv) > 2 else 72
W = int(argv[3]) if len(argv) > 3 else 1200
SAMPLES = int(argv[4]) if len(argv) > 4 else 8
H = W // 3
os.makedirs(OUT, exist_ok=True)
T = 1.0

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
sc.cycles.max_bounces = 0
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.image_settings.file_format = 'OPEN_EXR'
sc.render.image_settings.color_mode = 'RGBA'
sc.render.image_settings.color_depth = '16'
sc.render.image_settings.exr_codec = 'ZIP'
sc.world = bpy.data.worlds.new('W')
sc.world.color = (0, 0, 0)

cam_data = bpy.data.cameras.new('C')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 3.0          # largura 3, altura 1: x ∈ [-1.5, 1.5], y ∈ [-0.5, 0.5]
cam = bpy.data.objects.new('C', cam_data)
cam.location = (0, 0, 2)
sc.collection.objects.link(cam)
sc.camera = cam

bpy.ops.mesh.primitive_plane_add(size=1)
plane = bpy.context.active_object
plane.scale = (3.0, 1.0, 1.0)

mat = bpy.data.materials.new(NAME)
mat.use_nodes = True
nt = mat.node_tree
nt.nodes.clear()
N, L = nt.nodes, nt.links

def node(kind, **props):
    n = N.new(kind)
    for k, v in props.items():
        setattr(n, k, v)
    return n

def m(op, a, b=None, c=None):
    n = node('ShaderNodeMath', operation=op)
    for i, v in enumerate((a, b, c)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: L.new(v, n.inputs[i])
    return n.outputs[0]

def ramp(stops, inp, interp='LINEAR'):
    r = node('ShaderNodeValToRGB')
    cr = r.color_ramp
    cr.interpolation = interp
    st = [(p, (*c, 1)) for p, c in stops]
    cr.elements[0].position, cr.elements[0].color = st[0]
    cr.elements[1].position, cr.elements[1].color = st[-1]
    for p, c in st[1:-1]:
        e = cr.elements.new(p); e.color = c
    L.new(inp, r.inputs[0])
    return r.outputs[0]

def clamp01(v):
    return m('MINIMUM', m('MAXIMUM', v, 0.0), 1.0)

co = node('ShaderNodeTexCoord').outputs['Object']
sep = node('ShaderNodeSeparateXYZ'); L.new(co, sep.inputs[0])
# objeto em [-0.5, 0.5]² com escala 3×1: coordenadas de mundo
x = m('MULTIPLY', sep.outputs[0], 3.0)
y = sep.outputs[1]                                   # -0.5 embaixo, 0.5 em cima

tnode = node('ShaderNodeValue'); t = tnode.outputs[0]
a = m('DIVIDE', t, T)

def noise4(vx, vy, w, detail, rough, distortion=0.0):
    comb = node('ShaderNodeCombineXYZ')
    L.new(vx, comb.inputs[0]); L.new(vy, comb.inputs[1])
    nz = node('ShaderNodeTexNoise', noise_dimensions='4D')
    nz.inputs['Scale'].default_value = 1.0
    nz.inputs['Detail'].default_value = detail
    nz.inputs['Roughness'].default_value = rough
    nz.inputs['Distortion'].default_value = distortion
    L.new(comb.outputs[0], nz.inputs['Vector']); L.new(w, nz.inputs['W'])
    return nz.outputs['Fac']

def field(layer, shift):
    """Um ramo do ruído no tempo t - shift."""
    tt = m('SUBTRACT', t, shift)
    sx, sy = layer['scale']
    dx, dy = layer['drift']
    # inclinação (raios de luz): mistura x com y antes de esticar
    xs = m('ADD', x, m('MULTIPLY', y, layer.get('slant', 0.0)))
    vx = m('MULTIPLY', m('SUBTRACT', xs, m('MULTIPLY', tt, dx)), sx)
    vy = m('MULTIPLY', m('SUBTRACT', y, m('MULTIPLY', tt, dy)), sy)
    if layer.get('warp'):
        # ondulação (cortinas da aurora): desloca y por um seno lento de x
        vy = m('ADD', vy, m('MULTIPLY', m('SINE', m('ADD', m('MULTIPLY', x, layer['warp'][0]), m('MULTIPLY', tt, 2 * math.pi))), layer['warp'][1]))
    w = m('MULTIPLY', tt, layer['evol'])
    return noise4(vx, vy, w, layer['detail'], layer['rough'], layer.get('distortion', 0.0))

def layer_value(layer):
    n0, n1 = field(layer, 0.0), field(layer, T)
    mix = m('ADD', m('MULTIPLY', n0, m('SUBTRACT', 1.0, a)), m('MULTIPLY', n1, a))
    norm = m('SQRT', m('ADD', m('MULTIPLY', m('SUBTRACT', 1.0, a), m('SUBTRACT', 1.0, a)), m('MULTIPLY', a, a)))
    n = m('ADD', m('DIVIDE', m('SUBTRACT', mix, 0.5), norm), 0.5)
    if layer.get('ridge'):
        n = m('POWER', m('MAXIMUM', m('SUBTRACT', 1.0, m('MULTIPLY', m('ABSOLUTE', m('SUBTRACT', n, 0.5)), layer['ridge'])), 0.0), 2.0)
    # contraste em volta de um limiar
    v = clamp01(m('MULTIPLY', m('SUBTRACT', n, layer['lo']), 1.0 / max(1e-3, layer['hi'] - layer['lo'])))
    return m('POWER', v, layer.get('gamma', 1.0))

def curtain(args):
    """Borda inferior: soma de senos que andam voltas inteiras por loop (fecha perfeito)."""
    c, amp, f, length = args
    yy = m('ADD', y, 0.5)
    ph = m('MULTIPLY', t, 2 * math.pi / T)
    w1 = m('SINE', m('ADD', m('MULTIPLY', x, f), ph))
    w2 = m('SINE', m('SUBTRACT', m('MULTIPLY', x, f * 2.3), m('MULTIPLY', ph, 2.0)))
    w3 = m('SINE', m('ADD', m('MULTIPLY', x, f * 0.45), 1.3))
    base = m('ADD', c, m('MULTIPLY', m('ADD', m('ADD', w1, m('MULTIPLY', w2, 0.45)), m('MULTIPLY', w3, 0.8)), amp))
    d = m('SUBTRACT', yy, base)                       # >0 acima da borda
    up = m('EXPONENT', m('DIVIDE', m('MULTIPLY', m('MAXIMUM', d, 0.0), -1.0), length))
    down = m('EXPONENT', m('DIVIDE', m('MINIMUM', d, 0.0), 0.025))
    env = m('MULTIPLY', up, down)
    # 0 na borda, 1 lá em cima (para a cor)
    rel = clamp01(m('DIVIDE', m('MAXIMUM', d, 0.0), length * 2.2))
    return env, rel

def envelope(kind, args):
    """Onde a luz pode aparecer, em função da altura."""
    yy = m('ADD', y, 0.5)                             # 0 embaixo, 1 em cima
    if kind == 'full':
        return None
    if kind == 'bottom':                              # sobe do chão (brasas)
        return clamp01(m('POWER', clamp01(m('SUBTRACT', 1.0, m('DIVIDE', yy, args[0]))), args[1]))
    if kind == 'top':                                 # desce do teto (luz no abismo)
        return clamp01(m('POWER', clamp01(m('SUBTRACT', 1.0, m('DIVIDE', m('SUBTRACT', 1.0, yy), args[0]))), args[1]))
    if kind == 'curtain':                             # cortina: borda de baixo ondulada, raios sumindo para cima
        return curtain(args)[0]
    if kind == 'band':                                # faixa em volta de uma altura
        c, half, soft = args
        d = m('ABSOLUTE', m('SUBTRACT', yy, c))
        return clamp01(m('POWER', clamp01(m('SUBTRACT', 1.0, m('DIVIDE', d, half))), soft))
    raise ValueError(kind)

# soma das camadas (cada uma com sua cor)
total = None
for layer in P['layers']:
    v = layer_value(layer)
    env = envelope(layer['env'][0], layer['env'][1:]) if layer.get('env') else None
    if env is not None:
        v = m('MULTIPLY', v, env)
    # cor pela intensidade ou pela altura
    if layer.get('color_by') == 'curtain':
        c = ramp(layer['stops'], curtain(layer['env'][1:])[1], 'B_SPLINE')
    elif layer.get('color_by') == 'height':
        c = ramp(layer['stops'], clamp01(m('ADD', y, 0.5)), 'B_SPLINE')
    else:
        c = ramp(layer['stops'], v)
    strength = m('MULTIPLY', m('POWER', v, layer.get('emit_pow', 1.0)), layer['emit'])
    em = node('ShaderNodeEmission')
    L.new(c, em.inputs['Color']); L.new(strength, em.inputs['Strength'])
    if total is None:
        total = em.outputs[0]
    else:
        add = node('ShaderNodeAddShader')
        L.new(total, add.inputs[0]); L.new(em.outputs[0], add.inputs[1])
        total = add.outputs[0]

out = node('ShaderNodeOutputMaterial')
L.new(total, out.inputs['Surface'])
plane.data.materials.append(mat)

for i in range(FRAMES):
    tnode.outputs[0].default_value = T * i / FRAMES
    sc.render.filepath = os.path.join(OUT, f'{i:04d}.exr')
    bpy.ops.render.render(write_still=True)
    print('quadro', i + 1, '/', FRAMES, flush=True)
