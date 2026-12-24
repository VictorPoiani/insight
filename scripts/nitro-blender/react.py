"""
Reações animadas do Nitro em 3D (vinil brilhante), renderizadas no Cycles.

Uso: blender -b -P scripts/nitro-blender/react.py -- <reacao> <saida> [tamanho=192] [quadros=24] [amostras=48]
Reações: fire, heart, rocket, rainbow, crown, book.
Loop perfeito: toda animação é função de fase = quadro / quadros (0..1), com senos
de períodos inteiros e giros de voltas inteiras. Depois: react_post.py monta o WebP.
"""
import bpy, sys, math, os, random

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
FX = argv[0]
OUT = argv[1] if len(argv) > 1 else '/tmp/react-' + FX
SIZE = int(argv[2]) if len(argv) > 2 else 192
FRAMES = int(argv[3]) if len(argv) > 3 else 24
SAMPLES = int(argv[4]) if len(argv) > 4 else 48
os.makedirs(OUT, exist_ok=True)
TAU = math.tau

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
sc.cycles.max_bounces = 6
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = SIZE
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
sc.view_settings.look = 'None'
sc.frame_start, sc.frame_end = 0, FRAMES - 1

# mundo: estúdio suave (reflexo nos metais)
w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
wn = w.node_tree.nodes; bg = wn['Background']
grad = wn.new('ShaderNodeTexGradient'); tc = wn.new('ShaderNodeTexCoord'); mp = wn.new('ShaderNodeMapping')
ramp = wn.new('ShaderNodeValToRGB')
mp.inputs['Rotation'].default_value = (0, math.radians(-90), 0)
w.node_tree.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
w.node_tree.links.new(mp.outputs['Vector'], grad.inputs['Vector'])
w.node_tree.links.new(grad.outputs['Fac'], ramp.inputs['Fac'])
ramp.color_ramp.elements[0].color = (0.05, 0.05, 0.08, 1)
ramp.color_ramp.elements[1].color = (1.0, 0.97, 0.94, 1)
w.node_tree.links.new(ramp.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = 0.9

cam_d = bpy.data.cameras.new('C'); cam_d.lens = 85
cam = bpy.data.objects.new('C', cam_d); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -9.5, 1.2)
cam.rotation_euler = (math.radians(83), 0, 0)

def light(name, kind, loc, energy, size=2.0, color=(1, 1, 1), rot=None):
    d = bpy.data.lights.new(name, kind); d.energy = energy; d.color = color
    if kind == 'AREA': d.size = size
    o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.location = loc
    if rot: o.rotation_euler = rot
    else:
        # aponta para a origem
        import mathutils
        v = mathutils.Vector((0, 0, 0)) - mathutils.Vector(loc)
        o.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler()
    return o

light('key', 'AREA', (-3.5, -5, 5), 900, 4)
light('rim', 'AREA', (4, 3, 3), 600, 3, (0.85, 0.9, 1))
light('fill', 'AREA', (4, -5, -1), 180, 5, (1, 0.9, 0.85))

# ---------------------------------------------------------------- helpers
def mat(name, color, rough=0.25, metal=0.0, emit=None, estr=0.0, coat=0.6, alpha=1.0, sss=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat
    p.inputs['Coat Roughness'].default_value = 0.08
    if sss:
        p.inputs['Subsurface Weight'].default_value = sss
    if emit:
        p.inputs['Emission Color'].default_value = (*emit, 1)
        p.inputs['Emission Strength'].default_value = estr
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
    return m

def emissive(name, color, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial')
    e.inputs['Color'].default_value = (*color, 1); e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], o.inputs[0])
    return m

def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def put(o, m=None, smooth=True, sub=0):
    if m: o.data.materials.append(m)
    if smooth and o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
    if sub:
        md = o.modifiers.new('S', 'SUBSURF'); md.levels = md.render_levels = sub
    return o

def prim(kind, **kw):
    getattr(bpy.ops.mesh, 'primitive_' + kind + '_add')(**kw)
    return bpy.context.active_object

def empty(name, parent=None):
    e = bpy.data.objects.new(name, None); sc.collection.objects.link(e)
    if parent: e.parent = parent
    return e

def parent(o, p):
    o.parent = p
    return o

def key(o, f, **props):
    for k, v in props.items():
        setattr(o, k, v)
        o.keyframe_insert(data_path=k, frame=f)

def linear(o):
    if o.animation_data and o.animation_data.action:
        for fc in o.animation_data.action.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'

def anim(o, fn):
    """fn(fase 0..1) -> dict de propriedades; um quadro-chave por quadro (loop exato)."""
    for f in range(FRAMES + 1):
        key(o, f, **fn(f / FRAMES))
    linear(o)

rnd = random.Random(7)

# ---------------------------------------------------------------- cenas
def fire():
    root = empty('root'); root.scale = (0.8,) * 3; root.location = (0, 0, 0.05)
    # (cor, escala, deslocamento x, altura, força) — de trás para a frente
    tongues = [('#dc2626', 1.0, 0.0, 1.0, 5), ('#ea580c', 0.62, -0.62, 0.7, 6), ('#ea580c', 0.55, 0.66, 0.62, 6),
               ('#f97316', 0.78, 0.05, 0.85, 9), ('#fbbf24', 0.55, -0.05, 0.62, 14), ('#fef9c3', 0.3, 0.0, 0.42, 22)]
    for i, (c, s, x, hgt, st) in enumerate(tongues):
        o = prim('uv_sphere', segments=48, ring_count=32, radius=1)
        o.scale = (s * 1.0, 0.25, hgt * 1.55)
        o.location = (x, -0.3 * i, -1.55 + hgt * 1.25)
        tp = o.modifiers.new('T', 'SIMPLE_DEFORM'); tp.deform_method = 'TAPER'; tp.factor = -1.4; tp.deform_axis = 'Z'
        bd = o.modifiers.new('B', 'SIMPLE_DEFORM'); bd.deform_method = 'BEND'; bd.deform_axis = 'Y'
        put(o, emissive('fl%d' % i, hexc(c), st))
        parent(o, root)
        ph = i * 0.17
        anim(o, lambda t, s=s, hgt=hgt, ph=ph: {'scale': (s * (1 + 0.07 * math.sin(TAU * (2 * t + ph))), 0.25, hgt * 1.55 * (1 + 0.1 * math.sin(TAU * (3 * t + ph))))})
        for f in range(FRAMES + 1):
            bd.angle = 0.45 * math.sin(TAU * (f / FRAMES + ph)); bd.keyframe_insert('angle', frame=f)
    # brasas subindo
    em = emissive('ember', hexc('#fde68a'), 25)
    for i in range(9):
        b = put(prim('ico_sphere', subdivisions=2, radius=0.08), em)
        x0 = rnd.uniform(-1.1, 1.1); off = i / 9
        anim(b, lambda t, x0=x0, off=off: (lambda u: {'location': (x0 + 0.18 * math.sin(TAU * u * 2), -2.0, -0.6 + u * 3.4), 'scale': (max(0.001, math.sin(math.pi * u)),) * 3})((t + off) % 1))

def heart():
    mb = bpy.data.metaballs.new('H'); mb.resolution = 0.05; mb.render_resolution = 0.025; mb.threshold = 0.6
    o = bpy.data.objects.new('heart', mb); sc.collection.objects.link(o)
    tip = (0.0, -1.05)
    for sx in (-1, 1):
        top = (0.52 * sx, 0.38)
        e = mb.elements.new(); e.co = (top[0], 0, top[1]); e.radius = 0.78
        for k in range(1, 7):
            u = k / 7
            x = top[0] + (tip[0] - top[0]) * u + 0.18 * sx * math.sin(math.pi * u)
            z = top[1] + (tip[1] - top[1]) * u
            e = mb.elements.new(); e.co = (x, 0, z); e.radius = 0.72 * (1 - u) + 0.16
    for (z, r) in [(0.05, 0.85), (-0.45, 0.6)]:
        e = mb.elements.new(); e.co = (0, 0, z); e.radius = r
    o.scale = (1.15, 0.62, 1.15)
    o.data.materials.append(mat('pink', hexc('#f43f5e'), 0.16, sss=0.1, emit=hexc('#fb7185'), estr=0.35))
    def beat(t):
        u = t % 0.5 / 0.5
        k = 1 + 0.12 * math.exp(-((u - 0.12) ** 2) / 0.004) + 0.07 * math.exp(-((u - 0.32) ** 2) / 0.004)
        return {'scale': (1.15 * k, 0.62 * k, 1.15 * k), 'rotation_euler': (0, 0, math.radians(8) * math.sin(TAU * t))}
    anim(o, beat)
    # brilho
    sp = put(prim('uv_sphere', radius=0.2), emissive('shine', (1, 1, 1), 5)); sp.location = (-0.62, -0.75, 0.62); sp.scale = (1, 0.5, 0.7)
    sp.parent = o
    # anéis de pulso
    for i in range(2):
        r = prim('torus', major_radius=0.9, minor_radius=0.035)
        r.rotation_euler = (math.radians(90), 0, 0); r.location = (0, 0.4, 0)
        put(r, emissive('ring%d' % i, hexc('#fda4af'), 4))
        off = i * 0.5
        anim(r, lambda t, off=off: (lambda u: {'scale': (0.9 + u * 0.9,) * 3, 'hide_render': u > 0.85})(((t * 2) + off) % 1))
    # corações pequenos
    for i, (x, z) in enumerate([(-1.6, 0.4), (1.7, 0.9), (1.4, -1.0)]):
        s = put(prim('uv_sphere', radius=0.16), emissive('sp%d' % i, hexc('#fecdd3'), 8))
        anim(s, lambda t, x=x, z=z, i=i: (lambda u: {'location': (x, -0.3, z + u * 0.8), 'scale': (max(0.001, math.sin(math.pi * u)),) * 3})((t + i / 3) % 1))

def rocket():
    root = empty('root'); root.rotation_euler = (0, math.radians(-38), 0); root.scale = (0.78,) * 3
    body = put(prim('uv_sphere', segments=48, ring_count=32, radius=0.62), mat('white', hexc('#f8fafc'), 0.2), sub=0)
    body.scale = (1, 1, 2.0); parent(body, root)
    nose = put(prim('cone', vertices=48, radius1=0.6, depth=0.75), mat('red', hexc('#ef4444'), 0.2)); nose.location = (0, 0, 1.0); parent(nose, root)
    nose.scale = (0.98, 0.98, 1)
    win = put(prim('torus', major_radius=0.26, minor_radius=0.06), mat('rim', hexc('#94a3b8'), 0.2, metal=1)); win.rotation_euler = (math.radians(90), 0, 0); win.location = (0, -0.58, 0.25); parent(win, root)
    gl = put(prim('uv_sphere', radius=0.24), mat('glass', hexc('#38bdf8'), 0.05, emit=hexc('#7dd3fc'), estr=1.2)); gl.scale = (1, 0.4, 1); gl.location = (0, -0.56, 0.25); parent(gl, root)
    for k in range(3):
        a = TAU * k / 3 + math.pi / 2
        fin = put(prim('cube', size=1), mat('fin%d' % k, hexc('#ef4444'), 0.2), smooth=False)
        fin.scale = (0.5, 0.08, 0.55); fin.location = (0.62 * math.cos(a), 0.62 * math.sin(a), -0.95); fin.rotation_euler = (0, 0, a)
        bv = fin.modifiers.new('B', 'BEVEL'); bv.width = 0.05; bv.segments = 3
        parent(fin, root)
    noz = put(prim('cylinder', vertices=32, radius=0.34, depth=0.3), mat('noz', hexc('#475569'), 0.3, metal=1)); noz.location = (0, 0, -1.3); parent(noz, root)
    for i, (c, s, st) in enumerate([('#f97316', 0.42, 8), ('#fde047', 0.26, 16)]):
        f = put(prim('cone', vertices=32, radius1=s, depth=1.4), emissive('flame%d' % i, hexc(c), st)); f.rotation_euler = (math.pi, 0, 0); f.location = (0, -0.02 * i, -2.1)
        parent(f, root)
        anim(f, lambda t, i=i: {'scale': (1 + 0.15 * math.sin(TAU * (4 * t + i * 0.3)), 1 + 0.15 * math.sin(TAU * (4 * t + i * 0.3)), 0.8 + 0.3 * abs(math.sin(TAU * (3 * t + i * 0.25))))})
    anim(root, lambda t: {'location': (0.3 + 0.12 * math.sin(TAU * t), 0, 0.35 + 0.12 * math.sin(TAU * 2 * t)), 'rotation_euler': (0, math.radians(-38) + math.radians(4) * math.sin(TAU * t), 0)})
    # fumaça/estrelas passando
    sm = mat('smoke', hexc('#e2e8f0'), 0.6, coat=0)
    for i in range(6):
        p = put(prim('uv_sphere', radius=0.22), sm)
        off = i / 6
        anim(p, lambda t, off=off, i=i: (lambda u: {'location': (-0.4 - u * 1.4 + 0.3 * (i % 2), 0.4, -0.9 - u * 0.9), 'scale': (max(0.001, 1.2 * math.sin(math.pi * u)),) * 3})((t + off) % 1))

def rainbow():
    root = empty('root')
    cols = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7']
    for i, c in enumerate(cols):
        cu = bpy.data.curves.new('a%d' % i, 'CURVE'); cu.dimensions = '3D'
        sp = cu.splines.new('POLY'); n = 64; R = 1.75 - i * 0.22
        sp.points.add(n - 1)
        for k in range(n):
            a = math.pi * k / (n - 1)
            sp.points[k].co = (R * math.cos(a), 0, R * math.sin(a) - 0.6, 1)
        cu.bevel_depth = 0.115; cu.bevel_resolution = 6; cu.use_fill_caps = True
        o = bpy.data.objects.new('a%d' % i, cu); sc.collection.objects.link(o)
        o.data.materials.append(mat('c%d' % i, hexc(c), 0.2, emit=hexc(c), estr=0.25))
        parent(o, root)
    # nuvens nas pontas
    cl = mat('cloud', hexc('#ffffff'), 0.45, coat=0.2)
    for sx in (-1, 1):
        mb = bpy.data.metaballs.new('cl'); mb.resolution = 0.06; mb.render_resolution = 0.04
        o = bpy.data.objects.new('cloud', mb); sc.collection.objects.link(o)
        for (x, z, r) in [(-0.35, 0, 0.42), (0.1, 0.18, 0.5), (0.5, -0.02, 0.38), (0.05, -0.15, 0.4)]:
            e = mb.elements.new(); e.co = (x, 0, z); e.radius = r
        o.data.materials.append(cl); o.location = (sx * 1.2, -0.25, -0.62); o.scale = (1.1, 0.8, 0.9)
        parent(o, root)
        anim(o, lambda t, sx=sx: {'location': (sx * 1.2 + 0.05 * math.sin(TAU * t), -0.25, -0.62 + 0.05 * math.sin(TAU * (t + 0.25 * sx)))})
    anim(root, lambda t: {'location': (0, 0, 0.1 * math.sin(TAU * t)), 'rotation_euler': (0, math.radians(3) * math.sin(TAU * t), math.radians(10) * math.sin(TAU * t))})
    for i, (x, z) in enumerate([(-1.7, 1.2), (1.8, 0.8), (0.2, 1.75), (-0.6, -1.4)]):
        s = prim('ico_sphere', subdivisions=1, radius=0.13)
        put(s, emissive('st%d' % i, (1, 1, 0.9), 12), smooth=False); s.location = (x, -0.6, z)
        anim(s, lambda t, i=i: {'scale': (max(0.001, abs(math.sin(TAU * (t + i / 4)))),) * 3, 'rotation_euler': (0, TAU * t, 0)})

def crown():
    root = empty('root'); root.scale = (1.3,) * 3
    gold = mat('gold', hexc('#f5b301'), 0.16, metal=1.0, coat=0.3)
    band = put(prim('cylinder', vertices=64, radius=1.0, depth=0.55), gold); band.location = (0, 0, -0.6); parent(band, root)
    sol = band.modifiers.new('So', 'SOLIDIFY'); sol.thickness = 0.12
    # remove tampas: usa só o tubo (apaga faces de cima e de baixo)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(band.data)
    caps = [f for f in bm.faces if abs(f.normal.z) > 0.9]
    bmesh.ops.delete(bm, geom=caps, context='FACES'); bm.to_mesh(band.data); bm.free()
    bv = band.modifiers.new('B', 'BEVEL'); bv.width = 0.03; bv.segments = 3
    gems = [hexc('#e11d48')] * 5
    for k in range(5):
        a = TAU * k / 5
        sp = put(prim('cone', vertices=4, radius1=0.42, depth=0.9), gold, smooth=False)
        sp.location = (1.0 * math.cos(a), 1.0 * math.sin(a), 0.05); sp.rotation_euler = (0, 0, a + math.pi / 4)
        sp.scale = (1.25, 0.3, 1.15)
        sp.rotation_euler = (0, 0, a + math.pi / 2)
        parent(sp, root)
        ball = put(prim('uv_sphere', radius=0.12), mat('pearl%d' % k, hexc('#fffbeb'), 0.1, coat=1)); ball.location = (1.0 * math.cos(a), 1.0 * math.sin(a), 0.6); parent(ball, root)
        g = put(prim('ico_sphere', subdivisions=1, radius=0.15), mat('gem%d' % k, gems[k], 0.02, emit=gems[k], estr=1.5), smooth=False)
        g.location = (1.1 * math.cos(a), 1.1 * math.sin(a), -0.6); g.scale = (1, 1, 1.3); parent(g, root)
    root.rotation_euler = (math.radians(14), 0, 0)
    anim(root, lambda t: {'rotation_euler': (math.radians(14), 0, TAU * t / 5 * 1), 'location': (0, 0, 0.12 * math.sin(TAU * t))})
    # brilhos
    for i, (x, z) in enumerate([(-1.5, 0.9), (1.4, 1.2), (0.3, 1.5)]):
        s = put(prim('ico_sphere', subdivisions=1, radius=0.12), emissive('sh%d' % i, (1, 0.95, 0.7), 14), smooth=False); s.location = (x, -1.2, z)
        anim(s, lambda t, i=i: {'scale': (max(0.001, math.sin(math.pi * ((t + i / 3) % 1))) ** 2,) * 3})

def book():
    root = empty('root'); root.rotation_euler = (math.radians(62), 0, 0); root.scale = (1.05,) * 3
    cover = mat('cover', hexc('#7c3aed'), 0.3)
    paper = mat('paper', hexc('#fef3c7'), 0.7, coat=0)
    def page(name, side, m, z=0.0, thick=0.05, w=1.3, h=1.7):
        o = put(prim('cube', size=1), m, smooth=False); o.scale = (w, h, thick)
        o.data.transform(__import__('mathutils').Matrix.Translation((0.5 * side, 0, 0)))
        o.location = (0, 0, z)
        bd = o.modifiers.new('B', 'SIMPLE_DEFORM'); bd.deform_method = 'BEND'; bd.deform_axis = 'Y'; bd.angle = -0.25 * side
        return o
    for side in (-1, 1):
        c = page('cv', side, cover, -0.06, 0.06, 1.45, 1.9); c.rotation_euler = (0, math.radians(-8) * side, 0); parent(c, root)
        b = page('bl', side, paper, 0.04, 0.14, 1.32, 1.75); b.rotation_euler = (0, math.radians(-8) * side, 0); parent(b, root)
    # página virando (gira em torno da lombada)
    pv = empty('pivot', root); pv.location = (0, 0, 0.13)
    pg = put(prim('grid', x_subdivisions=24, y_subdivisions=4, size=1), paper); pg.scale = (1.3, 1.72, 1)
    pg.data.transform(__import__('mathutils').Matrix.Translation((0.5, 0, 0)))
    wv = pg.modifiers.new('B', 'SIMPLE_DEFORM'); wv.deform_method = 'BEND'; wv.deform_axis = 'Y'
    sol = pg.modifiers.new('S', 'SOLIDIFY'); sol.thickness = 0.015
    parent(pg, pv)
    def flip(t):
        u = min(1, max(0, (t - 0.15) / 0.6)); u = u * u * (3 - 2 * u)
        return {'rotation_euler': (0, -math.pi * u * 0.98 + math.radians(-8), 0)}
    anim(pv, flip)
    for f in range(FRAMES + 1):
        t = f / FRAMES; u = min(1, max(0, (t - 0.15) / 0.6))
        wv.angle = 0.9 * math.sin(math.pi * u); wv.keyframe_insert('angle', frame=f)
    # letrinhas douradas subindo
    gm = emissive('gold', hexc('#fbbf24'), 10)
    for i in range(7):
        s = put(prim('cube', size=0.1), gm, smooth=False)
        x0 = rnd.uniform(-1.0, 1.0); off = i / 7
        anim(s, lambda t, x0=x0, off=off, i=i: (lambda u: {'location': (x0 + 0.2 * math.sin(TAU * u), -0.3, 0.2 + u * 2.4), 'rotation_euler': (TAU * u, TAU * u * (1 + i % 2), 0), 'scale': (max(0.001, math.sin(math.pi * u)),) * 3})((t + off) % 1))
    anim(root, lambda t: {'location': (0, 0, -0.15 + 0.08 * math.sin(TAU * t))})

{'fire': fire, 'heart': heart, 'rocket': rocket, 'rainbow': rainbow, 'crown': crown, 'book': book}[FX]()

for f in range(FRAMES):
    sc.frame_set(f)
    sc.render.filepath = os.path.join(OUT, 'f_%04d.png' % f)
    bpy.ops.render.render(write_still=True)
