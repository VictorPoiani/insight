"""
Kit das molduras ilustradas em 3D (estilo "brinquedo de vinil" com contorno fino).

Geometria igual à das molduras de efeito: a imagem tem 2× o avatar, o avatar é o
círculo central de raio 0,25 (unidades do mundo = fração da largura da imagem).
Um disco "holdout" no plano z = 0 recorta o que passa por trás da foto, então UMA
camada sobre o avatar já dá a profundidade certa (o polvo abraça, a coroa fica atrás).

As ilustrações SVG antigas usam viewBox 0–100 com o avatar de raio 36,8 no centro;
`P(u, v, z)` converte essas coordenadas para o mundo, para manter a composição.
"""
import bpy, math, random, sys
from mathutils import Vector, Matrix, Euler, Quaternion

R = 0.25                       # raio do avatar
S = 0.0068                     # 1 unidade do SVG (0–100, avatar r = 36,8) em unidades do mundo
LINE = (0.11, 0.05, 0.045)     # traço #4a2c2a (linear)

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def P(u, v, z=0.0):
    """coordenada do SVG (0–100) → mundo"""
    return Vector(((u - 50) * S, -(v - 50) * S, z))

def polar(deg, r, z=0.0):
    """ângulo como no SVG (0° = topo, horário) e raio em unidades do mundo"""
    a = math.radians(deg - 90)
    return Vector((math.cos(a) * r, -math.sin(a) * r, z))

# ------------------------------------------------------------------ cena
FRAMES = 24
ANIM = []          # funções f(t) chamadas a cada quadro (t em [0, 1))

def args():
    a = sys.argv[sys.argv.index('--') + 1:]
    name, out = a[0], a[1]
    size = int(a[2]) if len(a) > 2 else 512
    frames = int(a[3]) if len(a) > 3 else 24
    still = '--still' in a
    return name, out, size, frames, still

def setup(out, size, frames):
    global FRAMES
    FRAMES = frames
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x = s.render.resolution_y = size
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    s.render.filepath = out.rstrip('/') + '/f_'
    s.frame_start, s.frame_end = 0, frames - 1
    e = s.eevee
    e.taa_render_samples = 32; e.use_gtao = True; e.gtao_distance = 0.08; e.gtao_factor = 1.1
    e.use_soft_shadows = True; e.shadow_cube_size = '1024'; e.shadow_cascade_size = '2048'
    e.use_bloom = False; e.use_ssr = True
    s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
    w = bpy.data.worlds.new('W'); s.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.55, 0.55, 0.62, 1); bg.inputs[1].default_value = 0.55
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); link(cam)
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.0; cam.location = (0, 0, 6); cam.data.clip_end = 20
    s.camera = cam
    # chave suave no alto à esquerda, preenchimento frio, recorte por trás
    light('key', (-1.6, 1.8, 3.2), 220, (1.0, 0.96, 0.9), 1.6)
    light('fill', (2.2, -1.2, 2.0), 70, (0.8, 0.86, 1.0), 2.5)
    light('rim', (0.6, 2.6, -0.6), 120, (1.0, 0.95, 0.9), 1.0)
    # disco que recorta o que fica atrás da foto
    hm = bpy.data.materials.new('holdout'); hm.use_nodes = True; nt = hm.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); hn = nt.nodes.new('ShaderNodeHoldout'); nt.links.new(hn.outputs[0], o.inputs[0])
    bpy.ops.mesh.primitive_circle_add(vertices=256, radius=R, fill_type='NGON', location=(0, 0, 0))
    d = bpy.context.active_object; d.name = 'avatar_holdout'; d.data.materials.append(hm)
    return s

def light(name, loc, energy, color, size):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.color = color; ld.size = size
    ob = bpy.data.objects.new(name, ld); link(ob); ob.location = loc
    ob.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return ob

def link(ob):
    bpy.context.scene.collection.objects.link(ob); return ob

def finish(still):
    s = bpy.context.scene
    for f in range(FRAMES):
        t = f / FRAMES
        for fn in ANIM:
            fn(t, f)
    # interpolação linear (loop perfeito)
    for a in bpy.data.actions:
        for fc in a.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'
    if still:
        s.frame_set(0); s.render.filepath = s.render.filepath + '0000.png'
        bpy.ops.render.render(write_still=True)
    else:
        bpy.ops.render.render(animation=True)

def anim(fn):
    ANIM.append(fn); return fn

def key(ob, f, loc=None, rot=None, scale=None):
    if loc is not None: ob.location = loc; ob.keyframe_insert('location', frame=f)
    if rot is not None: ob.rotation_euler = rot; ob.keyframe_insert('rotation_euler', frame=f)
    if scale is not None:
        ob.scale = scale if hasattr(scale, '__len__') else (scale,) * 3; ob.keyframe_insert('scale', frame=f)

def wobble(ob, amp_rot=(0, 0, 0.05), amp_loc=(0, 0, 0), amp_scale=0.0, phase=0.0, cycles=1):
    """balanço periódico em torno da pose atual"""
    base_l, base_r, base_s = ob.location.copy(), ob.rotation_euler.copy(), ob.scale.copy()
    def fn(t, f):
        w = math.sin((t * cycles + phase) * math.tau)
        key(ob, f, loc=base_l + Vector(amp_loc) * w,
            rot=Euler((base_r.x + amp_rot[0] * w, base_r.y + amp_rot[1] * w, base_r.z + amp_rot[2] * w)),
            scale=base_s * (1 + amp_scale * w))
    return anim(fn)

def spin(ob, axis='Z', turns=1):
    base = ob.rotation_euler.copy(); i = 'XYZ'.index(axis)
    def fn(t, f):
        r = base.copy(); r[i] += turns * t * math.tau; key(ob, f, rot=r)
    return anim(fn)

# ------------------------------------------------------------------ materiais
_MATS = {}
def mat(name, color, rough=0.45, metal=0.0, sss=0.0, coat=0.0, emit=0.0, alpha=1.0, spec=0.35, trans=0.0, ior=1.45):
    key_ = (name,)
    if key_ in _MATS: return _MATS[key_]
    c = lin(color) if isinstance(color, str) else color
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Specular IOR Level'].default_value = spec
    b.inputs['Coat Weight'].default_value = coat
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (0.05, 0.03, 0.02)
        b.inputs['Subsurface Scale'].default_value = 0.02
    if emit:
        b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emit
    if trans:
        b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior
        m.use_screen_refraction = True; m.blend_method = 'BLEND'
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha; m.blend_method = 'BLEND'
    _MATS[key_] = m
    return m

def emit(name, color, strength=2.0):
    if (name,) in _MATS: return _MATS[(name,)]
    c = lin(color) if isinstance(color, str) else color
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission')
    e.inputs[0].default_value = (*c, 1); e.inputs[1].default_value = strength; nt.links.new(e.outputs[0], o.inputs[0])
    _MATS[(name,)] = m; return m

def line_mat():
    if ('__line',) in _MATS: return _MATS[('__line',)]
    m = bpy.data.materials.new('line'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission')
    e.inputs[0].default_value = (*LINE, 1); e.inputs[1].default_value = 1.0; nt.links.new(e.outputs[0], o.inputs[0])
    m.use_backface_culling = True
    _MATS[('__line',)] = m; return m

def outline(ob, w=0.0028):
    """contorno de casco invertido (o traço marrom das ilustrações)"""
    if ob.type != 'MESH': return ob
    ob.data.materials.append(line_mat())
    sm = ob.modifiers.new('outline', 'SOLIDIFY'); sm.thickness = w; sm.offset = 1.0; sm.use_flip_normals = True
    sm.material_offset = len(ob.data.materials) - 1; sm.use_rim = False
    return ob

# ------------------------------------------------------------------ formas
def _finish(ob, m, smooth=True, line=True, sub=0, name=None):
    if name: ob.name = name
    if m: ob.data.materials.append(m) if ob.type == 'MESH' else ob.data.materials.append(m)
    if ob.type == 'MESH' and smooth:
        for p in ob.data.polygons: p.use_smooth = True
    if sub:
        sd = ob.modifiers.new('sub', 'SUBSURF'); sd.levels = sub; sd.render_levels = sub
    if line: outline(ob)
    return ob

def ball(loc, r, m, scale=(1, 1, 1), rot=(0, 0, 0), line=True, seg=32, name=None, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc)
    ob = bpy.context.active_object; ob.scale = scale; ob.rotation_euler = rot
    _finish(ob, m, line=line, name=name)
    if parent: set_parent(ob, parent)
    return ob

def box(loc, size, m, rot=(0, 0, 0), bevel=0.2, line=True, name=None, parent=None, seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.active_object; ob.scale = size; ob.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        bv = ob.modifiers.new('bevel', 'BEVEL'); bv.width = min(size) * bevel; bv.segments = seg; bv.limit_method = 'NONE'
    _finish(ob, m, smooth=True, line=line, name=name)
    ob.data.use_auto_smooth = True if hasattr(ob.data, 'use_auto_smooth') else None
    if parent: set_parent(ob, parent)
    return ob

def cyl(loc, r, depth, m, rot=(0, 0, 0), verts=32, line=True, name=None, parent=None, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    ob = bpy.context.active_object
    if bevel:
        bv = ob.modifiers.new('bevel', 'BEVEL'); bv.width = bevel; bv.segments = 3; bv.limit_method = 'ANGLE'
    _finish(ob, m, line=line, name=name)
    if parent: set_parent(ob, parent)
    return ob

def cone(loc, r1, r2, depth, m, rot=(0, 0, 0), verts=32, line=True, name=None, parent=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    ob = bpy.context.active_object; _finish(ob, m, line=line, name=name)
    if parent: set_parent(ob, parent)
    return ob

def torus(loc, R_, r, m, rot=(0, 0, 0), seg=96, mseg=16, line=True, name=None, parent=None, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R_, minor_radius=r, major_segments=seg, minor_segments=mseg, location=loc, rotation=rot)
    ob = bpy.context.active_object; ob.scale = scale; _finish(ob, m, line=line, name=name)
    if parent: set_parent(ob, parent)
    return ob

def tube(points, radius, m, taper=None, line=True, name='tube', parent=None, res=12, closed=False, cyclic=False, twist=0.0):
    """tubo por uma curva (pontos 3D); taper = lista de raios relativos por ponto"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.resolution_u = res
    cu.bevel_depth = radius; cu.bevel_resolution = 4; cu.use_fill_caps = True
    sp = cu.splines.new('NURBS' if not cyclic else 'NURBS'); sp.points.add(len(points) - 1)
    for i, p in enumerate(points):
        sp.points[i].co = (p[0], p[1], p[2], 1)
        if taper: sp.points[i].radius = taper[i]
        sp.points[i].tilt = twist * i
    sp.use_endpoint_u = not cyclic; sp.use_cyclic_u = cyclic; sp.order_u = min(4, len(points))
    ob = bpy.data.objects.new(name, cu); link(ob)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.active_object
    _finish(ob, m, line=line)
    if parent: set_parent(ob, parent)
    return ob

def ribbon(points, width, m, thick=0.003, line=True, name='ribbon', parent=None, res=10, cyclic=False, normal=(0, 0, 1)):
    """fita achatada (curva com perfil retangular)"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.resolution_u = res
    cu.extrude = width / 2; cu.bevel_depth = thick; cu.bevel_resolution = 1; cu.twist_mode = 'Z_UP'
    sp = cu.splines.new('NURBS'); sp.points.add(len(points) - 1)
    for i, p in enumerate(points): sp.points[i].co = (p[0], p[1], p[2], 1)
    sp.use_endpoint_u = not cyclic; sp.use_cyclic_u = cyclic; sp.order_u = min(4, len(points))
    ob = bpy.data.objects.new(name, cu); link(ob)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.convert(target='MESH'); ob = bpy.context.active_object
    _finish(ob, m, line=line)
    if parent: set_parent(ob, parent)
    return ob

def slab(pts2d, depth, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.25, line=True, name='slab', parent=None, scale=1.0):
    """placa: contorno 2D extrudado com borda arredondada (folhas, cartas, pétalas)"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = depth / 2; cu.bevel_depth = depth * bevel; cu.bevel_resolution = 3
    sp = cu.splines.new('POLY'); sp.points.add(len(pts2d) - 1)
    for i, p in enumerate(pts2d): sp.points[i].co = (p[0] * scale, p[1] * scale, 0, 1)
    sp.use_cyclic_u = True
    ob = bpy.data.objects.new(name, cu); link(ob); ob.location = loc; ob.rotation_euler = rot
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.convert(target='MESH'); ob = bpy.context.active_object
    _finish(ob, m, line=line, smooth=False)
    ob.modifiers.new('ws', 'WEIGHTED_NORMAL') if False else None
    if parent: set_parent(ob, parent)
    return ob

def blob(elements, m, name='blob', line=True, res=0.012, parent=None, threshold=0.6):
    """corpo orgânico por metaballs → malha. elements = [(loc, raio, (sx, sy, sz))]"""
    mb = bpy.data.metaballs.new(name); mb.resolution = res; mb.render_resolution = res; mb.threshold = threshold
    for e in elements:
        loc, r = e[0], e[1]; sc = e[2] if len(e) > 2 else None
        el = mb.elements.new(); el.co = loc; el.radius = r
        if sc: el.type = 'ELLIPSOID'; el.size_x, el.size_y, el.size_z = sc
        if len(e) > 3: el.use_negative = e[3]
    ob = bpy.data.objects.new(name, mb); link(ob)
    bpy.context.view_layer.update()
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects: o.select_set(False)
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH'); ob = bpy.context.active_object; ob.name = name
    _finish(ob, m, line=line)
    if parent: set_parent(ob, parent)
    return ob

def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    ob = bpy.data.objects.new(name, None); link(ob); ob.location = loc; ob.rotation_euler = rot
    if parent: set_parent(ob, parent)
    return ob

def set_parent(ob, parent):
    """pai sem inversa: as coordenadas passadas na criação ficam LOCAIS ao pai"""
    ob.parent = parent
    return ob

def eye(loc, r, parent=None, look=(0, 0), white=True, sleepy=False, z=0.0):
    """olhinho brilhante (preto com dois reflexos); sleepy = risquinho fechado"""
    if sleepy:
        pts = [(loc[0] - r, loc[1], loc[2] + r * 0.2), (loc[0], loc[1] - r * 0.55, loc[2] + r * 0.4), (loc[0] + r, loc[1], loc[2] + r * 0.2)]
        return tube(pts, r * 0.22, mat('eyeink', '#2b1a17', 0.6), line=False, parent=parent, name='eye')
    e = ball(loc, r, mat('eyeink', '#2b1a17', 0.2, coat=1.0), scale=(1, 1.15, 0.6), line=False, parent=parent, name='eye')
    ball((loc[0] - r * 0.3 + look[0] * r, loc[1] + r * 0.35 + look[1] * r, loc[2] + r * 0.55), r * 0.32, emit('glint', '#ffffff', 3.0), line=False, parent=parent)
    ball((loc[0] + r * 0.3 + look[0] * r, loc[1] - r * 0.3 + look[1] * r, loc[2] + r * 0.5), r * 0.14, emit('glint', '#ffffff', 3.0), line=False, parent=parent)
    return e

def blush(loc, r, parent=None, color='#ff8fa3'):
    return ball(loc, r, mat('blush', color, 0.8, alpha=0.65), scale=(1.3, 0.8, 0.2), line=False, parent=parent)

def rng(seed):
    return random.Random(seed)

# ------------------------------------------------------------------ formas 2D prontas
def heart_pts(s=1.0, n=40):
    out = []
    for i in range(n):
        t = i / n * math.tau
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        out.append((x / 17 * s, y / 17 * s))
    return out

def leaf_pts(L=1.0, W=0.35, n=16):
    """folha em gota: base em (0,0), ponta em (L,0); W = largura relativa ao comprimento"""
    W = W * L
    up = [(L * i / n, W * math.sin(math.pi * i / n) * (1 - 0.35 * i / n)) for i in range(n + 1)]
    dn = [(L * i / n, -W * math.sin(math.pi * i / n) * (1 - 0.35 * i / n)) for i in range(n - 1, 0, -1)]
    return up + dn

def star_pts(R_=1.0, r_=0.45, n=5, rot=90):
    out = []
    for i in range(n * 2):
        a = math.radians(rot) + i * math.pi / n; rr = R_ if i % 2 == 0 else r_
        out.append((math.cos(a) * rr, math.sin(a) * rr))
    return out

def circle_pts(r=1.0, n=24):
    return [(math.cos(i / n * math.tau) * r, math.sin(i / n * math.tau) * r) for i in range(n)]

def heart(loc, size, m, depth=None, rot=(0, 0, 0), parent=None, line=True):
    return slab(heart_pts(size), depth or size * 0.35, m, loc=loc, rot=rot, bevel=0.2, parent=parent, line=line, name='heart')

def leaf(loc, L, m, ang=0.0, W=0.35, depth=0.004, parent=None, line=True, tilt=(0, 0)):
    return slab(leaf_pts(L, W), depth, m, loc=loc, rot=(tilt[0], tilt[1], ang), bevel=0.3, parent=parent, line=line, name='leaf')

def daisy(loc, r, petal='#ffffff', center='#ffc83d', n=10, parent=None, rot=0.0):
    root = empty('daisy', loc, (0, 0, rot), parent=parent)
    pm = mat('petal_' + petal, petal, 0.6, sss=0.2)
    for i in range(n):
        a = i / n * math.tau
        slab(leaf_pts(r, 0.32), r * 0.18, pm, loc=(0, 0, 0), rot=(0, 0, a), parent=root, line=True)
    ball((0, 0, r * 0.15), r * 0.38, mat('dcenter_' + center, center, 0.7), scale=(1, 1, 0.6), parent=root)
    return root

def float_loop(ob, amp=(0, 0.01, 0), rot=(0, 0, 0), phase=0.0, cycles=1):
    """sobe e desce em loop em torno da posição atual"""
    return wobble(ob, amp_rot=rot, amp_loc=amp, phase=phase, cycles=cycles)

def rise_loop(ob, dy, phase=0.0, fade=True, sway=0.0):
    """sobe dy e reinicia (corações, bolhas, Zzz): escala cresce, sobe e some"""
    b = ob.location.copy(); s0 = ob.scale.copy()
    def fn(t, f):
        u = (t + phase) % 1.0
        sc = math.sin(math.pi * u) ** 0.6 if fade else 1.0
        key(ob, f, loc=b + Vector((sway * math.sin(u * math.tau), dy * u, 0)), scale=s0 * max(sc, 0.0001))
    return anim(fn)

def orbit_loop(ob, center, rx, ry, phase=0.0, turns=1, z=None, bank=0.0):
    def fn(t, f):
        a = (t * turns + phase) * math.tau
        p = Vector((center[0] + math.cos(a) * rx, center[1] + math.sin(a) * ry, z if z is not None else center[2] + math.sin(a) * 0.02))
        key(ob, f, loc=p, rot=(0, 0, a + math.pi / 2 + bank))
    return anim(fn)

def crescent(d0, d1, r_in, r_out, m, z=0.0, depth=0.008, taper=True, line=True, name='crescent', n=40, bevel=0.3):
    """faixa curva no plano da tela (folhas em crescente, pergaminho, aros parciais)"""
    outer, inner = [], []
    for k in range(n + 1):
        u = k / n; d = d0 + (d1 - d0) * u
        w = math.sin(math.pi * u) ** 0.6 if taper else 1.0
        mid = (r_in + r_out) / 2; hw = (r_out - r_in) / 2 * max(w, 0.04)
        outer.append(tuple(polar(d, mid + hw)[:2])); inner.append(tuple(polar(d, mid - hw)[:2]))
    return slab(outer + inner[::-1], depth, m, loc=(0, 0, z), bevel=bevel, line=line, name=name)

def flatband(points, width, m, thick=0.0025, line=True, name='band', parent=None, taper=None, res=12):
    """fita larga deitada no plano da tela (vista de cima): tubo achatado em Z"""
    ob = tube(points, width / 2, m, taper=taper, line=False, name=name, res=res)
    zc = sum(p[2] for p in points) / len(points); k = thick / width
    for v in ob.data.vertices: v.co.z = zc + (v.co.z - zc) * k * 2
    if line: outline(ob)
    if parent: set_parent(ob, parent)
    return ob
