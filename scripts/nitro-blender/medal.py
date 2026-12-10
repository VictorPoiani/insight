"""
Medalhas das patentes (níveis 1–5) e selo do Insight Nitro, em metal de verdade (Cycles).

Uso: blender -b -P scripts/nitro-blender/medal.py -- <peça> <saida> [tamanho=192] [quadros=24] [amostras=48]
Peças: tier-1 (cobre), tier-2 (aço), tier-3 (ouro), tier-4 (safira), tier-5 (prisma), nitro (selo).
O emblema em relevo é o mesmo desenho das tags das patentes (16×16), extrudado.
Loop: a medalha balança ±18° e volta (fase 0..1), e o reflexo corre junto.
"""
import bpy, sys, math, os, tempfile, addon_utils, mathutils

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PIECE = argv[0]
OUT = argv[1] if len(argv) > 1 else '/tmp/medal-' + PIECE
SIZE = int(argv[2]) if len(argv) > 2 else 192
FRAMES = int(argv[3]) if len(argv) > 3 else 24
SAMPLES = int(argv[4]) if len(argv) > 4 else 48
os.makedirs(OUT, exist_ok=True)
TAU = math.tau

bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable('io_curve_svg')
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 8
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = SIZE
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
sc.frame_start, sc.frame_end = 0, FRAMES - 1

# estúdio com faixas de luz (é o que dá cara de metal)
w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
nt = w.node_tree; bg = nt.nodes['Background']
tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
ramp = nt.nodes.new('ShaderNodeValToRGB')
nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
cr = ramp.color_ramp; cr.interpolation = 'EASE'
cr.elements[0].position = 0.0; cr.elements[0].color = (0.02, 0.02, 0.03, 1)
cr.elements[1].position = 1.0; cr.elements[1].color = (0.9, 0.9, 0.95, 1)
for p, c in [(0.4, (0.25, 0.25, 0.28)), (0.52, (1.4, 1.35, 1.3)), (0.6, (0.3, 0.3, 0.34)), (0.8, (0.75, 0.75, 0.8))]:
    e = cr.elements.new(p); e.color = (*c, 1)
nt.links.new(ramp.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 1.0

cam_d = bpy.data.cameras.new('C'); cam_d.type = 'ORTHO'; cam_d.ortho_scale = 2.5
cam = bpy.data.objects.new('C', cam_d); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -10, 0); cam.rotation_euler = (math.radians(90), 0, 0)

def light(loc, energy, size, color=(1, 1, 1)):
    d = bpy.data.lights.new('L', 'AREA'); d.energy = energy; d.size = size; d.color = color
    o = bpy.data.objects.new('L', d); sc.collection.objects.link(o); o.location = loc
    v = mathutils.Vector((0, 0, 0)) - mathutils.Vector(loc)
    o.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler()
    return o

light((-3, -5, 4), 400, 3)
light((4, -3, -2), 150, 4, (0.85, 0.9, 1))
sweep = light((-6, -3, 0), 900, 0.8)  # reflexo que corre pela medalha

def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def metal(name, color, rough=0.22):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1); p.inputs['Metallic'].default_value = 1.0
    p.inputs['Roughness'].default_value = rough
    return m

def gem(name, color, emit=0.4):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1); p.inputs['Roughness'].default_value = 0.04
    p.inputs['Transmission Weight'].default_value = 0.6; p.inputs['IOR'].default_value = 1.77
    p.inputs['Coat Weight'].default_value = 1.0
    p.inputs['Emission Color'].default_value = (*color, 1); p.inputs['Emission Strength'].default_value = emit
    return m

def prism(name):
    """Metal iridescente: a cor muda com o ângulo (Layer Weight → arco-íris)."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes['Principled BSDF']
    lw = t.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.6
    r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'B_SPLINE'
    cs = ['#4285F4', '#34A853', '#FBBC05', '#EA4335', '#a855f7']
    r.color_ramp.elements[0].color = (*hexc(cs[0]), 1); r.color_ramp.elements[1].color = (*hexc(cs[-1]), 1)
    for i, c in enumerate(cs[1:-1]):
        e = r.color_ramp.elements.new((i + 1) / (len(cs) - 1)); e.color = (*hexc(c), 1)
    t.links.new(lw.outputs['Facing'], r.inputs['Fac']); t.links.new(r.outputs['Color'], p.inputs['Base Color'])
    t.links.new(r.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = 0.45
    p.inputs['Metallic'].default_value = 0.85; p.inputs['Roughness'].default_value = 0.3
    return m

EMBLEM = {
    'tier-1': 'M2.2 4.2 L8 8.6 L13.8 4.2 L13.8 7.4 L8 11.8 L2.2 7.4 Z M6.8 12.9 A1.2 1.2 0 1 0 9.2 12.9 A1.2 1.2 0 1 0 6.8 12.9 Z',
    'tier-2': 'M8 1.4 L13.6 3.4 V8 C13.6 11.4 11.2 13.6 8 14.8 C4.8 13.6 2.4 11.4 2.4 8 V3.4 Z M8 3.4 L11.6 4.8 V8 C11.6 10.4 10 12 8 12.8 Z',
    'tier-3': 'M3 9.2 C3 5 5.2 2.4 8 2.4 C10.8 2.4 13 5 13 9.2 L12.2 14.6 H3.8 Z M3.8 7.0 H7.4 V8.0 H3.8 Z M8.6 7.0 H12.2 V8.0 H8.6 Z',
    'tier-4': 'M1.8 5 L4.6 8 L8 2.6 L11.4 8 L14.2 5 L13 12 H3 Z M3 12.6 H13 V14.4 H3 Z',
    'tier-5': 'M7.3 0.6 H8.7 V1.6 H9.6 V2.8 H8.7 V3.8 H7.3 V2.8 H6.4 V1.6 H7.3 Z M4.6 4.4 H11.4 L10.2 8 H5.8 Z M5.8 8.6 H10.2 L11 12 H5 Z M3.6 12.4 H12.4 L13 13.4 H3 Z M2.6 13.8 H13.4 V15.2 H2.6 Z',
    'nitro': 'M13.4 5.2 L8.6 12.6 H11.6 L10.6 18.8 L15.4 11.4 H12.4 Z',
}

def emblem(d, depth, mat, scale, view=16):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {view} {view}" width="{view}" height="{view}"><path fill-rule="evenodd" d="{d}"/></svg>'
    fd, path = tempfile.mkstemp(suffix='.svg'); os.write(fd, svg.encode()); os.close(fd)
    before = set(bpy.data.objects)
    bpy.ops.import_curve.svg(filepath=path)
    objs = [o for o in bpy.data.objects if o not in before]
    o = objs[0]
    cu = o.data; cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    # centra: o SVG entra em metros (1 px = 1/90 in?) — normaliza pelo bbox
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
    dims = max(o.dimensions.x, o.dimensions.y)
    k = scale / dims
    o.scale = (k, k, k)
    cu.extrude = depth / k; cu.bevel_depth = depth * 0.45 / k; cu.bevel_resolution = 3
    o.location = (0, 0, 0)
    o.rotation_euler = (math.radians(90), 0, 0)
    cu.materials.clear(); cu.materials.append(mat)
    return o

def disc(r, depth, mat, verts=96, bevel=0.06):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, rotation=(math.radians(90), 0, 0))
    o = bpy.context.active_object
    bv = o.modifiers.new('B', 'BEVEL'); bv.width = bevel; bv.segments = 4; bv.limit_method = 'ANGLE'
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(mat)
    return o

def ring(R, r, mat, y=0):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=96, minor_segments=16, rotation=(math.radians(90), 0, 0))
    o = bpy.context.active_object; o.location.y = y
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(mat)
    return o

root = bpy.data.objects.new('root', None); sc.collection.objects.link(root)
def own(o):
    o.parent = root
    return o

LOOK = {
    'tier-1': dict(body=metal('cu', hexc('#c2703a'), 0.3), rim=metal('cu2', hexc('#e0915a'), 0.2), emb=metal('cu3', hexc('#f4b183'), 0.32)),
    'tier-2': dict(body=metal('st', hexc('#7c8a9c'), 0.28), rim=metal('st2', hexc('#cbd5e1'), 0.12), emb=metal('st3', hexc('#e2e8f0'), 0.3), inlay=gem('blue', hexc('#0284c7'), 0.2)),
    'tier-3': dict(body=metal('au', hexc('#c99a1a'), 0.3), rim=metal('au2', hexc('#f2c230'), 0.14), emb=metal('au3', hexc('#ffe27a'), 0.3)),
    'tier-4': dict(body=gem('sap', hexc('#0b5aa6'), 0.15), rim=metal('au4', hexc('#f2c230'), 0.14), emb=metal('au5', hexc('#ffe27a'), 0.3)),
    'tier-5': dict(body=prism('pr'), rim=metal('pt', hexc('#e5e7eb'), 0.1), emb=metal('pt2', hexc('#f8fafc'), 0.3)),
}

if PIECE == 'nitro':
    # selo: prisma hexagonal de cristal com raio de metal
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=1.05, depth=0.42, rotation=(math.radians(90), 0, 0))
    hexo = bpy.context.active_object; hexo.rotation_euler = (math.radians(90), math.radians(30), 0)
    bv = hexo.modifiers.new('B', 'BEVEL'); bv.width = 0.1; bv.segments = 4
    m = bpy.data.materials.new('nx'); m.use_nodes = True
    t = m.node_tree; p = t.nodes['Principled BSDF']
    tc2 = t.nodes.new('ShaderNodeTexCoord'); g = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB')
    t.links.new(tc2.outputs['Window'], g.inputs[0])
    mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.1; mr.inputs['From Max'].default_value = 0.9
    t.links.new(g.outputs['Y'], mr.inputs['Value']); t.links.new(mr.outputs['Result'], r.inputs['Fac'])
    r.color_ramp.elements[0].color = (*hexc('#be185d'), 1); r.color_ramp.elements[1].color = (*hexc('#0284c7'), 1)
    e = r.color_ramp.elements.new(0.5); e.color = (*hexc('#7c3aed'), 1)
    t.links.new(r.outputs['Color'], p.inputs['Base Color']); t.links.new(r.outputs['Color'], p.inputs['Emission Color'])
    p.inputs['Emission Strength'].default_value = 0.25
    p.inputs['Roughness'].default_value = 0.25; p.inputs['Coat Weight'].default_value = 0.6
    p.inputs['Transmission Weight'].default_value = 0.05; p.inputs['IOR'].default_value = 1.5
    hexo.data.materials.append(m)
    for pp in hexo.data.polygons: pp.use_smooth = False
    own(hexo)
    bm = metal('bolt', hexc('#fff7ed'), 0.25); bp = bm.node_tree.nodes['Principled BSDF']; bp.inputs['Emission Color'].default_value = (1, 0.97, 0.9, 1); bp.inputs['Emission Strength'].default_value = 0.5
    bolt = own(emblem(EMBLEM['nitro'], 0.06, bm, 1.25, view=24))
    bolt.location = (0, -0.24, 0)
    cam_d.ortho_scale = 2.45
else:
    L = LOOK[PIECE]
    own(disc(1.0, 0.22, L['body']))
    own(ring(1.0, 0.075, L['rim']))
    own(ring(0.82, 0.025, L['rim'], y=-0.11))
    em = own(emblem(EMBLEM[PIECE], 0.05, L['emb'], 1.08))
    em.location = (0, -0.12, 0)
    if PIECE == 'tier-2':
        # faixa azul na diagonal por trás do escudo
        bpy.ops.mesh.primitive_cube_add(size=1)
        b = bpy.context.active_object; b.scale = (1.7, 0.02, 0.2); b.rotation_euler = (0, math.radians(-40), 0); b.location = (0, -0.115, 0)
        b.data.materials.append(L['inlay']); own(b)
    if PIECE == 'tier-5':
        for k in range(8):
            a = TAU * k / 8
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.05, location=(0.9 * math.cos(a), -0.13, 0.9 * math.sin(a)))
            s = bpy.context.active_object; s.data.materials.append(gem('g%d' % k, hexc(['#4285F4', '#34A853', '#FBBC05', '#EA4335'][k % 4]), 1.5)); own(s)

for f in range(FRAMES + 1):
    t = f / FRAMES
    root.rotation_euler = (0, 0, math.radians(18) * math.sin(TAU * t)); root.keyframe_insert('rotation_euler', frame=f)
    sweep.location = (-6 + 12 * ((t + 0.15) % 1.0), -3, 1.0); sweep.keyframe_insert('location', frame=f)
for o in (root, sweep):
    for fc in o.animation_data.action.fcurves:
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'

for f in range(FRAMES):
    sc.frame_set(f)
    sc.render.filepath = os.path.join(OUT, 'f_%04d.png' % f)
    bpy.ops.render.render(write_still=True)
