"""
Peças comuns das aberturas de perfil renderizadas no Blender (Eevee).
As cenas são scripts: blender -b -P <cena>.py -- <pasta-saida> <w> <h> [fps]
"""
import bpy, math, random, sys
from mathutils import Vector

def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = a[0] if a else '/tmp/intro'
    w = int(a[1]) if len(a) > 1 else 1280
    h = int(a[2]) if len(a) > 2 else 720
    fps = int(a[3]) if len(a) > 3 else 30
    return out, w, h, fps

def reset(out, w, h, fps, frames, bloom=(0.8, 0.12, 6.5)):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = 100
    s.render.fps = fps
    s.frame_start, s.frame_end = 0, frames - 1
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGB'
    s.render.filepath = out.rstrip('/') + '/f_'
    e = s.eevee
    e.use_bloom = True
    e.bloom_threshold, e.bloom_intensity, e.bloom_radius = bloom
    e.bloom_knee = 0.6
    e.taa_render_samples = 16
    e.use_gtao = False
    # Standard: as cores saem como escritas (AgX/Filmic desbotam os azuis saturados)
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    w_ = bpy.data.worlds.new('W'); s.world = w_
    w_.use_nodes = True
    w_.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
    return s

def camera(loc, look=(0, 0, 0), lens=50, portrait=False):
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    bpy.context.scene.collection.objects.link(cam)
    cam.location = loc
    d = Vector(look) - Vector(loc)
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    cam.data.sensor_fit = 'HORIZONTAL' if portrait else 'VERTICAL'
    bpy.context.scene.camera = cam
    return cam

def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob

def mesh_obj(name, verts, faces, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    for p in me.polygons:
        p.use_smooth = smooth
    return link(bpy.data.objects.new(name, me))

def emit_mat(name, color, strength=1.0, alpha=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*color, 1)
    em.inputs['Strength'].default_value = strength
    if alpha is None:
        nt.links.new(em.outputs[0], o.inputs[0])
    else:
        tr = nt.nodes.new('ShaderNodeBsdfTransparent')
        mx = nt.nodes.new('ShaderNodeMixShader')
        mx.inputs[0].default_value = alpha
        nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], o.inputs[0])
        m.blend_method = 'BLEND'; m.shadow_method = 'NONE'
    return m

def key(obj, path, frame, value, interp='BEZIER', index=-1):
    setattr_path(obj, path, value)
    obj.keyframe_insert(data_path=path, frame=frame, index=index)
    ad = obj.animation_data if hasattr(obj, 'animation_data') else None
    if ad and ad.action:
        for fc in ad.action.fcurves:
            if fc.data_path == path:
                for kp in fc.keyframe_points:
                    if kp.co[0] == frame:
                        kp.interpolation = interp

def setattr_path(obj, path, value):
    if '[' in path:  # ex.: inputs[0].default_value
        exec(f'obj.{path} = value', {'obj': obj, 'value': value})
    else:
        setattr(obj, path, value)

def ease(t, kind='inout'):
    t = max(0.0, min(1.0, t))
    if kind == 'in': return t * t * t
    if kind == 'out': return 1 - (1 - t) ** 3
    return 3 * t * t - 2 * t * t * t

def render():
    bpy.ops.render.render(animation=True)

# ---------------------------------------------------------------- peças de tela
class Screen:
    """Base da tela: converte (x, y, profundidade) em torno de um centro no mundo."""
    def __init__(self, cam, center):
        self.cam = cam; self.c = Vector(center)
        self.view = (self.c - cam.location).normalized()
        self.right = self.view.cross(Vector((0, 0, 1))).normalized()
        self.up = self.right.cross(self.view).normalized()
    def __call__(self, x, y, depth=0.0):
        return self.c + self.right * x + self.up * y + self.view * depth
    def face(self, ob):
        """gira o objeto para o eixo Z local apontar para a câmera"""
        ob.rotation_euler = (-self.view).to_track_quat('Z', 'Y').to_euler()

def plane(name):
    ob = mesh_obj(name, [(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [(0, 1, 2, 3)])
    ob.data.uv_layers.new()
    for i, l in enumerate(ob.data.uv_layers[0].data):
        l.uv = [(0, 0), (1, 0), (1, 1), (0, 1)][i]
    return ob

def glow(scr, name, color, size, depth, keys, falloff=2.2, x=0.0, y=0.0):
    """brilho radial aditivo, sempre de frente para a câmera; keys = [(quadro, força)]"""
    ob = plane(name); ob.location = scr(x, y, depth); ob.scale = (size, size, 1); scr.face(ob)
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    ad = nt.nodes.new('ShaderNodeAddShader')
    tc = nt.nodes.new('ShaderNodeTexCoord'); gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'
    pw = nt.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = falloff
    mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'
    nt.links.new(tc.outputs['Object'], gr.inputs[0]); nt.links.new(gr.outputs[1], pw.inputs[0]); nt.links.new(pw.outputs[0], mu.inputs[0])
    em.inputs['Color'].default_value = (*color, 1)
    nt.links.new(mu.outputs[0], em.inputs['Strength'])
    nt.links.new(em.outputs[0], ad.inputs[0]); nt.links.new(tr.outputs[0], ad.inputs[1]); nt.links.new(ad.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'
    ob.data.materials.append(m)
    for f, v in keys:
        mu.inputs[1].default_value = v; mu.inputs[1].keyframe_insert('default_value', frame=f)
    return ob

def keys(socket, pairs, path='default_value'):
    for f, v in pairs:
        setattr(socket, path, v); socket.keyframe_insert(path, frame=f)

def still_or_anim(s, out):
    if '--still' in sys.argv:
        for fr in [int(x) for x in sys.argv[sys.argv.index('--still') + 1].split(',')]:
            s.frame_set(fr); s.render.filepath = out.rstrip('/') + f'/still_{fr:03d}.png'
            bpy.ops.render.render(write_still=True)
    else:
        render()

# ---------------------------------------------------------------- biblioteca de efeitos
def const_before(objs, t0):
    """interpolação constante para chaves antes de t0 (nada se mexe antes da hora)"""
    for ob in objs:
        for ad in (getattr(ob, 'animation_data', None),
                   getattr(getattr(ob, 'node_tree', None), 'animation_data', None)):
            if ad and ad.action:
                for fc in ad.action.fcurves:
                    for kp in fc.keyframe_points:
                        if kp.co[0] < t0 - 0.01:
                            kp.interpolation = 'CONSTANT'

def strength(mat):
    return mat.node_tree.nodes['Emission'].inputs['Strength']

def backdrop(scr, depth, stops, size=40, keys_=None, center=(0, 0), squash=1.0):
    """fundo de gradiente radial; stops = [(posição, (r,g,b))] do centro para fora"""
    ob = plane('backdrop'); ob.location = scr(center[0], center[1], depth); ob.scale = (size, size * squash, 1); scr.face(ob)
    m = bpy.data.materials.new('backdrop'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
    tc = nt.nodes.new('ShaderNodeTexCoord'); ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'
    cr = nt.nodes.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
    el[0].position, el[0].color = stops[0][0], (*stops[0][1], 1)
    el[1].position, el[1].color = stops[-1][0], (*stops[-1][1], 1)
    for p, c in stops[1:-1]:
        e = el.new(p); e.color = (*c, 1)
    nt.links.new(tc.outputs['Object'], ln.inputs[0]); nt.links.new(ln.outputs['Value'], cr.inputs[0])
    nt.links.new(cr.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], o.inputs[0])
    ob.data.materials.append(m)
    if keys_: keys(em.inputs['Strength'], keys_)
    return ob, em

def billboard_mat(name, color, alpha_tex=None, noise=None, strength_=1.0, additive=True, ramp=None):
    """material de cartão: cor * (gradiente radial | ruído) como alfa; aditivo ou alfa normal"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'; nt.links.new(tc.outputs['Object'], gr.inputs[0])
    a = gr.outputs[1]
    if noise:
        nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = noise.get('scale', 2.5)
        nz.inputs['Detail'].default_value = noise.get('detail', 8); nz.inputs['Roughness'].default_value = noise.get('rough', 0.6)
        if 'w' in noise:
            nz.noise_dimensions = '4D'; keys(nz.inputs['W'], noise['w'])
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = noise.get('offset', (0, 0, 0))
        nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], nz.inputs['Vector'])
        rr = nt.nodes.new('ShaderNodeMapRange'); rr.inputs['From Min'].default_value = noise.get('lo', 0.42); rr.inputs['From Max'].default_value = noise.get('hi', 0.68)
        nt.links.new(nz.outputs['Fac'], rr.inputs['Value'])
        mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'
        nt.links.new(rr.outputs[0], mu.inputs[0]); nt.links.new(gr.outputs[1], mu.inputs[1]); a = mu.outputs[0]
        if ramp:   # cor pelo ruído (claro no miolo, escuro na borda)
            cr = nt.nodes.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
            el[0].color = (*ramp[0], 1); el[1].color = (*ramp[1], 1)
            nt.links.new(nz.outputs['Fac'], cr.inputs[0]); nt.links.new(cr.outputs[0], em.inputs['Color'])
    if not (noise and ramp):
        em.inputs['Color'].default_value = (*color, 1)
    gain = nt.nodes.new('ShaderNodeMath'); gain.operation = 'MULTIPLY'; gain.inputs[1].default_value = strength_
    nt.links.new(a, gain.inputs[0])
    if additive:
        ad = nt.nodes.new('ShaderNodeAddShader'); nt.links.new(gain.outputs[0], em.inputs['Strength'])
        nt.links.new(em.outputs[0], ad.inputs[0]); nt.links.new(tr.outputs[0], ad.inputs[1]); nt.links.new(ad.outputs[0], o.inputs[0])
    else:
        em.inputs['Strength'].default_value = 1.0
        cl = nt.nodes.new('ShaderNodeClamp'); nt.links.new(gain.outputs[0], cl.inputs[0])
        mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(cl.outputs[0], mx.inputs[0])
        nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'; m.show_transparent_back = True
    return m, gain

def card(scr, name, mat, x, y, depth, size, sy=None):
    ob = plane(name); ob.location = scr(x, y, depth); ob.scale = (size, sy or size, 1); scr.face(ob)
    ob.data.materials.append(mat); return ob

def burst(scr, n, colors, t0, t1, dist=(3, 9), size=(0.025, 0.06), strength_=6.0, seed=1, gravity=0.0,
          depth=(-3, 2), spread=None, origin=(0, 0, 0), shape='ico', stretch=1.0):
    """faíscas que estouram do centro em t0 e somem até t1"""
    rng = random.Random(seed)
    mats = [emit_mat(f'b{seed}_{i}', c, strength_) for i, c in enumerate(colors)]
    out = []
    for i in range(n):
        if shape == 'ico':
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(*size))
        else:
            bpy.ops.mesh.primitive_cube_add(size=rng.uniform(*size) * 2)
        ob = bpy.context.active_object; ob.data.materials.append(mats[i % len(mats)])
        a = rng.uniform(*(spread or (0, 2 * math.pi))); d = rng.uniform(*dist); dp = rng.uniform(*depth); dl = rng.uniform(0, 3)
        spin = Vector((rng.uniform(-9, 9), rng.uniform(-9, 9), rng.uniform(-9, 9)))
        for f in range(max(0, int(t0) - 1), int(t1) + 1):
            t = (f - t0 - dl) / max(1, (t1 - t0 - dl))
            if t < 0:
                ob.location = scr(origin[0], origin[1], origin[2]); sc = 0.0
            else:
                k = ease(min(t, 1), 'out')
                ob.location = scr(origin[0] + math.cos(a) * d * k, origin[1] + math.sin(a) * d * k - gravity * t * t, origin[2] + dp * k)
                sc = 1.5 * max(0, 1 - t) ** 0.6
            ob.scale = (sc, sc, sc * stretch); ob.rotation_euler = tuple(spin * max(t, 0))
            for p in ('location', 'scale', 'rotation_euler'): ob.keyframe_insert(p, frame=f)
        ob.scale = (0, 0, 0); ob.keyframe_insert('scale', frame=0)
        out.append(ob)
    return out

def shockwave(scr, color, t0, t1, s0=0.6, s1=9.0, strength_=6.0, minor=0.03, depth=0.0, x=0.0, y=0.0, tilt=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=minor, major_segments=128, minor_segments=8)
    ob = bpy.context.active_object; ob.location = scr(x, y, depth)
    if tilt is None: scr.face(ob)
    else: ob.rotation_euler = tilt
    m = add_mat('wave', color, strength_); ob.data.materials.append(m); st = strength(m)
    for f, sc, v in [(0, 0.0, 0.0), (t0 - 1, 0.0, 0.0), (t0, s0, strength_), (t1, s1, 0.0)]:
        ob.scale = (sc,) * 3; ob.keyframe_insert('scale', frame=f)
        st.default_value = v; st.keyframe_insert('default_value', frame=f)
    const_before([ob, m], t0)
    return ob

def starfield(scr, n, depth=(4, 12), spread=14, colors=((1, 1, 1), (0.78, 0.82, 1.0), (1.0, 0.9, 0.65)), size=(0.01, 0.03), strength_=2.5, seed=3, twinkle=None):
    rng = random.Random(seed); mats = [emit_mat(f'star{seed}_{i}', c, strength_) for i, c in enumerate(colors)]
    out = []
    for i in range(n):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(*size) * (2 if rng.random() < 0.05 else 1))
        ob = bpy.context.active_object; ob.data.materials.append(mats[i % len(mats)])
        ob.location = scr(rng.uniform(-spread, spread), rng.uniform(-spread * 0.7, spread * 0.7), rng.uniform(*depth))
        out.append(ob)
    return out

def text3d(scr, body, font, size, x, y, depth, color, strength_=1.0, extrude=0.0, bevel=0.0, mat=None, align='CENTER'):
    cu = bpy.data.curves.new('txt', 'FONT'); cu.body = body
    if font: cu.font = bpy.data.fonts.load(font)
    cu.size = size; cu.align_x = align; cu.align_y = 'CENTER'; cu.extrude = extrude; cu.bevel_depth = bevel
    ob = link(bpy.data.objects.new('txt', cu)); ob.location = scr(x, y, depth); scr.face(ob)
    cu.materials.append(mat or emit_mat('txt', color, strength_))
    return ob

def toon_mat(name, color, shade=0.55, rim=None, emit=0.0, light=(0.4, -0.7, 0.6)):
    """material de 'desenho': duas faixas de luz por normal + borda clara opcional (sem depender de luzes)"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    dot = nt.nodes.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = Vector(light).normalized()
    nt.links.new(geo.outputs['Normal'], dot.inputs[0])
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.interpolation = 'CONSTANT'; el = cr.color_ramp.elements
    dark = tuple(c * shade for c in color)
    el[0].position, el[0].color = 0.0, (*dark, 1); el[1].position, el[1].color = 0.62, (*[min(1, c * 1.18) for c in color], 1)
    e = el.new(0.25); e.color = (*color, 1)
    rmp = nt.nodes.new('ShaderNodeMapRange'); rmp.inputs['From Min'].default_value = -1; nt.links.new(dot.outputs['Value'], rmp.inputs['Value'])
    nt.links.new(rmp.outputs[0], cr.inputs[0])
    col = cr.outputs[0]
    if rim:
        lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.25
        st = nt.nodes.new('ShaderNodeMath'); st.operation = 'GREATER_THAN'; st.inputs[1].default_value = 0.62
        nt.links.new(lw.outputs['Facing'], st.inputs[0])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; nt.links.new(st.outputs[0], mx.inputs['Factor'])
        nt.links.new(col, mx.inputs['A']); mx.inputs['B'].default_value = (*rim, 1); col = mx.outputs['Result']
    nt.links.new(col, em.inputs['Color']); em.inputs['Strength'].default_value = 1.0 + emit
    nt.links.new(em.outputs[0], o.inputs[0])
    return m

def outline(ob, thickness=0.02, color=(0.02, 0.02, 0.04)):
    """contorno de desenho (casco invertido)"""
    m = bpy.data.materials.new('ink'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (*color, 1)
    nt.links.new(em.outputs[0], o.inputs[0]); m.use_backface_culling = True
    ob.data.materials.append(m)
    sol = ob.modifiers.new('ink', 'SOLIDIFY'); sol.thickness = thickness; sol.offset = 1; sol.use_flip_normals = True
    sol.material_offset = len(ob.data.materials) - 1
    return m

def anim_scale(ob, pairs):
    for f, sc in pairs:
        ob.scale = sc if isinstance(sc, tuple) else (sc,) * 3; ob.keyframe_insert('scale', frame=f)

def anim_loc(ob, pairs):
    for f, p in pairs:
        ob.location = p; ob.keyframe_insert('location', frame=f)

def camera_move(cam, pairs, shake=None, seed=9):
    """aproximação/afastamento suave da câmera; shake = (t0, t1, força) adiciona tremor que decai"""
    rng = random.Random(seed)
    base = cam.location.copy(); fwd = cam.matrix_world.to_quaternion() @ Vector((0, 0, -1))
    rot0 = cam.rotation_euler.copy()
    frames = sorted(set([f for f, _ in pairs] + (list(range(int(shake[0]), int(shake[1]) + 1)) if shake else [])))
    def dolly(f):
        for (fa, da), (fb, db) in zip(pairs, pairs[1:]):
            if fa <= f <= fb:
                return da + (db - da) * ease((f - fa) / max(1, fb - fa))
        return pairs[-1][1] if f > pairs[-1][0] else pairs[0][1]
    for f in frames:
        cam.location = base + fwd * dolly(f)
        cam.rotation_euler = rot0.copy()
        if shake and shake[0] <= f <= shake[1]:
            k = shake[2] * (1 - (f - shake[0]) / max(1, shake[1] - shake[0])) ** 2
            cam.location += Vector((rng.uniform(-1, 1), 0, rng.uniform(-1, 1))) * k
            cam.rotation_euler.z += rng.uniform(-1, 1) * k * 0.03
        cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f)

def polar_fire(name, r0, r1, ramp, w_keys, flow_keys, k_ang=6.0, k_rad=3.0, strength_=1.6, edge=0.45, scale=1.4):
    """anel de fogo: ruído 4D em coordenadas polares escoando para fora; ramp = [(pos, (r,g,b,a))]"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    ang = nt.nodes.new('ShaderNodeMath'); ang.operation = 'ARCTAN2'; nt.links.new(sep.outputs['Y'], ang.inputs[0]); nt.links.new(sep.outputs['X'], ang.inputs[1])
    ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; nt.links.new(tc.outputs['Object'], ln.inputs[0])
    # ângulo como círculo (sem costura): cos/sin * k
    c = nt.nodes.new('ShaderNodeMath'); c.operation = 'COSINE'; nt.links.new(ang.outputs[0], c.inputs[0])
    s = nt.nodes.new('ShaderNodeMath'); s.operation = 'SINE'; nt.links.new(ang.outputs[0], s.inputs[0])
    flow = nt.nodes.new('ShaderNodeValue'); keys(flow.outputs[0], flow_keys)
    rr = nt.nodes.new('ShaderNodeMath'); rr.operation = 'SUBTRACT'; nt.links.new(ln.outputs['Value'], rr.inputs[0]); nt.links.new(flow.outputs[0], rr.inputs[1])
    rk = nt.nodes.new('ShaderNodeMath'); rk.operation = 'MULTIPLY'; rk.inputs[1].default_value = k_rad; nt.links.new(rr.outputs[0], rk.inputs[0])
    ck = nt.nodes.new('ShaderNodeMath'); ck.operation = 'MULTIPLY'; ck.inputs[1].default_value = k_ang; nt.links.new(c.outputs[0], ck.inputs[0])
    sk = nt.nodes.new('ShaderNodeMath'); sk.operation = 'MULTIPLY'; sk.inputs[1].default_value = k_ang; nt.links.new(s.outputs[0], sk.inputs[0])
    cmb = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(ck.outputs[0], cmb.inputs[0]); nt.links.new(sk.outputs[0], cmb.inputs[1]); nt.links.new(rk.outputs[0], cmb.inputs[2])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.noise_dimensions = '4D'; nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = 7; nz.inputs['Roughness'].default_value = 0.62; nz.inputs['Distortion'].default_value = 0.4
    keys(nz.inputs['W'], w_keys); nt.links.new(cmb.outputs[0], nz.inputs['Vector'])
    # perfil radial: forte perto de r0, some em r1 (com a borda recortada pelo ruído)
    rn = nt.nodes.new('ShaderNodeMapRange'); rn.inputs['From Min'].default_value = r0; rn.inputs['From Max'].default_value = r1
    rn.inputs['To Min'].default_value = 1.0; rn.inputs['To Max'].default_value = 0.0; nt.links.new(ln.outputs['Value'], rn.inputs['Value'])
    inner = nt.nodes.new('ShaderNodeMapRange'); inner.inputs['From Min'].default_value = r0 - 0.15; inner.inputs['From Max'].default_value = r0 + 0.05
    nt.links.new(ln.outputs['Value'], inner.inputs['Value'])
    prof = nt.nodes.new('ShaderNodeMath'); prof.operation = 'MULTIPLY'; nt.links.new(rn.outputs[0], prof.inputs[0]); nt.links.new(inner.outputs[0], prof.inputs[1])
    v = nt.nodes.new('ShaderNodeMath'); v.operation = 'MULTIPLY'; nt.links.new(nz.outputs['Fac'], v.inputs[0]); nt.links.new(prof.outputs[0], v.inputs[1])
    v2 = nt.nodes.new('ShaderNodeMapRange'); v2.inputs['From Min'].default_value = edge * 0.5; v2.inputs['From Max'].default_value = edge + 0.35
    nt.links.new(v.outputs[0], v2.inputs['Value'])
    gain = nt.nodes.new('ShaderNodeMath'); gain.operation = 'MULTIPLY'; gain.inputs[1].default_value = 1.0
    nt.links.new(v2.outputs[0], gain.inputs[0])
    cr = nt.nodes.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
    el[0].position, el[0].color = ramp[0][0], ramp[0][1]; el[1].position, el[1].color = ramp[-1][0], ramp[-1][1]
    for p, col in ramp[1:-1]:
        e = el.new(p); e.color = col
    nt.links.new(gain.outputs[0], cr.inputs[0])
    nt.links.new(cr.outputs[0], em.inputs['Color']); em.inputs['Strength'].default_value = strength_
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(cr.outputs['Alpha'], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'; m.show_transparent_back = True
    return m, gain

def disc(name, r0, r1, seg=128):
    V, Fc = [], []
    for i in range(seg):
        a = i / seg * 2 * math.pi
        V += [(math.cos(a) * r0, math.sin(a) * r0, 0), (math.cos(a) * r1, math.sin(a) * r1, 0)]
    for i in range(seg):
        j = (i + 1) % seg; Fc.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    return mesh_obj(name, V, Fc, smooth=True)

def magic_circle(scr, name, radius, color, strength_, depth=0.0, ticks=48, glyphs=12, seed=4):
    """círculo mágico: anéis finos, marcas e losangos — vira um objeto só para girar"""
    rng = random.Random(seed); root = bpy.data.objects.new(name, None); link(root)
    root.location = scr(0, 0, depth); scr.face(root)
    mat = add_mat(name, color, strength_)
    def ringm(r, w):
        ob = disc(name + 'r', r - w, r + w, 160); ob.parent = root; ob.data.materials.append(mat); return ob
    ringm(radius, 0.012); ringm(radius * 0.86, 0.008); ringm(radius * 1.08, 0.006)
    V, Fc = [], []
    for i in range(ticks):
        a = i / ticks * 2 * math.pi; l = 0.06 if i % 4 else 0.12
        r0 = radius * 0.86 + 0.01; r1 = r0 + l
        ca, sa = math.cos(a), math.sin(a); w = 0.008
        b = len(V); V += [(ca * r0 - sa * w, sa * r0 + ca * w, 0), (ca * r1 - sa * w, sa * r1 + ca * w, 0), (ca * r1 + sa * w, sa * r1 - ca * w, 0), (ca * r0 + sa * w, sa * r0 - ca * w, 0)]
        Fc.append((b, b + 1, b + 2, b + 3))
    for i in range(glyphs):
        a = (i + 0.5) / glyphs * 2 * math.pi; r = radius * 0.97; s = 0.05
        ca, sa = math.cos(a), math.sin(a); cx, cy = ca * r, sa * r
        b = len(V); V += [(cx + ca * s * 1.6, cy + sa * s * 1.6, 0), (cx - sa * s, cy + ca * s, 0), (cx - ca * s * 1.6, cy - sa * s * 1.6, 0), (cx + sa * s, cy - ca * s, 0)]
        Fc.append((b, b + 1, b + 2, b + 3))
    t = mesh_obj(name + 't', V, Fc); t.parent = root; t.data.materials.append(mat)
    return root, mat

def add_mat(name, color, strength_=1.0):
    """emissão aditiva: com força 0 fica invisível (nunca vira preto)"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); em.name = 'Emission'
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); ad = nt.nodes.new('ShaderNodeAddShader')
    em.inputs['Color'].default_value = (*color, 1); em.inputs['Strength'].default_value = strength_
    nt.links.new(em.outputs[0], ad.inputs[0]); nt.links.new(tr.outputs[0], ad.inputs[1]); nt.links.new(ad.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'
    return m
