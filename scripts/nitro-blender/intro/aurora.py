"""
Aurora Boreal (Celestial, lendária) — 2,4 s.
Fiorde gelado à noite, montanhas nevadas espelhadas na água. Cortinas de
aurora ondulam e ganham força, uma estrela cadente risca o céu e (≈70 %) a
aurora se dobra numa coroa de raios verde-violeta que explode no alto.
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 72; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.75, 0.07, 6.5))
rng = random.Random(66)
cam = camera((0, -12, 0.3), (0, 0, 0.3), lens=34 if PORTRAIT else 40, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.3))
STAR, BOOM = F(0.42), F(0.7)
WZ = -1.7          # linha d'água

sky, sky_em = backdrop(scr, 16, [(0, (0.02, 0.08, 0.12)), (0.5, (0.01, 0.025, 0.06)), (1, (0.003, 0.005, 0.02))], size=46, center=(0, -1))
keys(sky_em.inputs['Strength'], [(0, 0.9), (BOOM, 1.4), (N - 1, 1.15)])
starfield(scr, 160, depth=(13, 15), spread=14, size=(0.006, 0.018), strength_=1.8, seed=8)

def aurora_mat(name, seed, cols):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); ad = nt.nodes.new('ShaderNodeAddShader')
    tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['UV'], sp.inputs[0])
    # estrias verticais: ruído com u esticado
    cb = nt.nodes.new('ShaderNodeCombineXYZ'); mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 34
    nt.links.new(sp.outputs['X'], mu.inputs[0]); nt.links.new(mu.outputs[0], cb.inputs['X'])
    mv = nt.nodes.new('ShaderNodeMath'); mv.operation = 'MULTIPLY'; mv.inputs[1].default_value = 0.6; nt.links.new(sp.outputs['Y'], mv.inputs[0]); nt.links.new(mv.outputs[0], cb.inputs['Y'])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.noise_dimensions = '4D'; nz.inputs['Scale'].default_value = 1.0; nz.inputs['Detail'].default_value = 4
    keys(nz.inputs['W'], [(0, seed), (N - 1, seed + 1.6)]); nt.links.new(cb.outputs[0], nz.inputs['Vector'])
    st = nt.nodes.new('ShaderNodeMapRange'); st.inputs['From Min'].default_value = 0.35; st.inputs['From Max'].default_value = 0.75
    nt.links.new(nz.outputs['Fac'], st.inputs['Value'])
    # perfil vertical: base forte, topo esmaecendo
    pv = nt.nodes.new('ShaderNodeFloatCurve'); c = pv.mapping.curves[0]
    c.points[0].location = (0, 0.0); c.points[1].location = (1, 0.0)
    c.points.new(0.06, 1.0); c.points.new(0.3, 0.55); c.points.new(0.7, 0.15)
    pv.mapping.update(); nt.links.new(sp.outputs['Y'], pv.inputs['Value'])
    a = nt.nodes.new('ShaderNodeMath'); a.operation = 'MULTIPLY'; nt.links.new(st.outputs[0], a.inputs[0]); nt.links.new(pv.outputs[0], a.inputs[1])
    # bordas laterais suaves
    eu = nt.nodes.new('ShaderNodeFloatCurve'); c2 = eu.mapping.curves[0]
    c2.points[0].location = (0, 0.0); c2.points[1].location = (1, 0.0); c2.points.new(0.12, 1.0); c2.points.new(0.88, 1.0)
    eu.mapping.update(); nt.links.new(sp.outputs['X'], eu.inputs['Value'])
    a2 = nt.nodes.new('ShaderNodeMath'); a2.operation = 'MULTIPLY'; nt.links.new(a.outputs[0], a2.inputs[0]); nt.links.new(eu.outputs[0], a2.inputs[1])
    gain = nt.nodes.new('ShaderNodeMath'); gain.operation = 'MULTIPLY'; gain.inputs[1].default_value = 1.0; nt.links.new(a2.outputs[0], gain.inputs[0])
    cr = nt.nodes.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
    el[0].position, el[0].color = 0.0, (*cols[0], 1); el[1].position, el[1].color = 1.0, (*cols[-1], 1)
    for p, col in cols[1:-1]:
        e = el.new(p); e.color = (*col, 1)
    nt.links.new(sp.outputs['Y'], cr.inputs[0]); nt.links.new(cr.outputs[0], em.inputs['Color']); nt.links.new(gain.outputs[0], em.inputs['Strength'])
    nt.links.new(em.outputs[0], ad.inputs[0]); nt.links.new(tr.outputs[0], ad.inputs[1]); nt.links.new(ad.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'; m.show_transparent_back = True
    return m, gain

COLS = [(0.1, 1.0, 0.45), (0.35, (0.15, 1.0, 0.7)), (0.65, (0.35, 0.4, 1.0)), (0.75, 0.2, 1.0)]
def curtain(name, x0, x1, base, height, depth, seed, amp, ph, gk, flip=False):
    n = 90; V, Fc, UV = [], [], []
    for i in range(n + 1):
        u = i / n; V += [(0, 0, 0), (0, 0, 0)]
    for i in range(n):
        Fc.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    ob = mesh_obj(name, V, Fc); uvl = ob.data.uv_layers.new()
    for poly in ob.data.polygons:
        for li, vi in zip(poly.loop_indices, poly.vertices):
            uvl.data[li].uv = ((vi // 2) / n, vi % 2)
    def pos(f, i, top):
        u = i / n; x = x0 + (x1 - x0) * u
        w = amp * math.sin(u * 7.0 + f * 0.09 + ph) + amp * 0.5 * math.sin(u * 15 - f * 0.13 + ph * 2)
        k = max(0.0, (f - (BOOM - 8)) / 8.0) if f < BOOM else 1.0
        zb = base + 0.6 * math.sin(u * 3.1 + ph + f * 0.04) + w * 0.3
        hh = height * (1 + 0.5 * k) * (0.85 + 0.15 * math.sin(u * 9 + f * 0.2))
        z = zb + (hh if top else 0)
        d = depth + w * 2.2
        if flip: z = 2 * WZ - z
        return scr(x, z, d)
    ob.shape_key_add(name='basis')
    for v_i in range(len(V)): ob.data.vertices[v_i].co = pos(0, v_i // 2, v_i % 2)
    ob.data.shape_keys.key_blocks['basis'].data.foreach_set('co', [c for v in ob.data.vertices for c in v.co])
    STEP = 6
    for f0 in range(0, N + STEP, STEP):
        sk = ob.shape_key_add(name=f'k{f0}', from_mix=False)
        for v_i in range(len(V)):
            p = pos(f0, v_i // 2, v_i % 2); b = ob.data.shape_keys.key_blocks['basis'].data[v_i].co
            sk.data[v_i].co = p
        for f, val in [(f0 - STEP, 0.0), (f0, 1.0), (f0 + STEP, 0.0)]:
            sk.value = val; sk.keyframe_insert('value', frame=f)
        if f0 == 0:
            sk.value = 1.0; sk.keyframe_insert('value', frame=0)
    for sk in ob.data.shape_keys.key_blocks[1:]:
        for fc in ob.data.shape_keys.animation_data.action.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
    m, g = aurora_mat(name + 'm', seed, COLS)
    keys(g.inputs[1], gk); ob.data.materials.append(m)
    # basis = zero (relativo): desloca tudo para as shape keys
    return ob
def gk(a, b, c):
    return [(0, a), (F(0.2), a * 1.2), (F(0.4), b), (STAR + 3, b * 1.3), (BOOM - 4, b), (BOOM, c), (BOOM + 8, c * 0.6), (N - 1, c * 0.5)]
CUR = [(-10, 5, 0.2, 3.8, 12, 1.0, 0.9, 0.0, gk(0.6, 1.6, 3.2)), (-3, 11, 1.0, 3.4, 11, 3.0, 0.8, 1.7, gk(0.4, 1.3, 2.8)), (-11, 1, 1.9, 2.8, 11.5, 5.0, 0.7, 3.1, gk(0.25, 1.0, 2.4))]
for i, (x0, x1, base, hgt, d, seed, amp, ph, kk) in enumerate(CUR):
    curtain(f'aur{i}', x0, x1, base, hgt, d, seed, amp, ph, kk)
    curtain(f'aurR{i}', x0, x1, base, hgt, d, seed, amp, ph, [(f, v * 0.3) for f, v in kk], flip=True)
glow(scr, 'aurglow', (0.15, 0.9, 0.55), 12, 12.5, [(0, 0.12), (F(0.4), 0.25), (BOOM, 0.6), (N - 1, 0.3)], 1.6, y=1.5)

# montanhas nevadas + reflexo
def mountain(name, pts, depth, body, snow, snow_h, rbody, rsnow):
    shape(name, pts, body, depth)
    shape(name + 'R', [(x, 2 * WZ - z) for x, z in pts], rbody, depth)
    for k in range(1, len(pts) - 1):
        (ax, az), (bx, bz), (cx, cz) = pts[k - 1], pts[k], pts[k + 1]
        if bz > az and bz > cz and bz - WZ > snow_h:
            L = lambda q, u: (bx + (q[0] - bx) * u, bz + (q[1] - bz) * u)
            sp = [(bx, bz), L((cx, cz), 0.3), L((cx, cz), 0.18), ((bx + L((cx, cz), 0.2)[0]) / 2, L((cx, cz), 0.26)[1] - 0.05), L((ax, az), 0.16), L((ax, az), 0.32)]
            shape(f'{name}s{k}', sp, snow, depth - 0.01)
            shape(f'{name}sR{k}', [(x, 2 * WZ - z) for x, z in sp], rsnow, depth - 0.01)
def ridge(seed, n, xr, zmin, zmax):
    r = random.Random(seed); pts = [(-xr, WZ - 0.01)]
    x = -xr
    while x < xr:
        x += r.uniform(0.8, 2.2); pts.append((min(x, xr), r.uniform(zmin, zmax)))
        x += r.uniform(0.6, 1.6); pts.append((min(x, xr), r.uniform(WZ + 0.2, zmin)))
    pts.append((xr, WZ - 0.01)); return pts
mountain('mtB', ridge(3, 10, 16, 0.4, 2.2), 10, emit_mat('mtbm', (0.02, 0.04, 0.07), 1.0), emit_mat('snb', (0.2, 0.34, 0.45), 1.0), 1.2, emit_mat('mtbr', (0.01, 0.022, 0.04), 1.0), emit_mat('snbr', (0.06, 0.12, 0.16), 1.0))
mountain('mtF', ridge(9, 10, 16, -0.6, 0.8), 7, emit_mat('mtfm', (0.007, 0.013, 0.026), 1.0), emit_mat('snf', (0.32, 0.5, 0.6), 1.0), 1.0, emit_mat('mtfr', (0.004, 0.008, 0.016), 1.0), emit_mat('snfr', (0.08, 0.14, 0.18), 1.0))
# água: escurece o reflexo e tremula
WAT, wg = billboard_mat('water', (0.02, 0.05, 0.08), noise=dict(scale=6, detail=3, lo=0.3, hi=0.7, w=[(0, 0), (N - 1, 2)]), strength_=0.0, additive=False)
keys(wg.inputs[1], [(0, 0.55), (N - 1, 0.55)])
wc = card(scr, 'watercard', WAT, 0, WZ - 3.5, 5.0, 16, 3.5)
SHIM = add_mat('shim', (0.3, 1.0, 0.7), 0.0)
keys(strength(SHIM), [(0, 0.3), (BOOM, 1.4), (N - 1, 0.6)])
for i in range(40):
    x = rng.uniform(-9, 9); z = WZ - rng.uniform(0.1, 2.5); l = rng.uniform(0.2, 0.8)
    st = stroke(f'sh{i}', [(x - l / 2, z), (x + l / 2, z)], SHIM, 0.008, 4.5)
    st.location.x = 0.15 * math.sin(i); st.keyframe_insert('location', frame=0); st.location.x = -0.15 * math.sin(i); st.keyframe_insert('location', frame=N - 1)
# margem e pinheiros
PINE = emit_mat('pine', (0.003, 0.006, 0.01))
shore = [(-16, -12), (-16, -2.3)] + [(-16 + i * 0.5, -2.35 + 0.12 * math.sin(i * 0.9)) for i in range(65)] + [(16, -2.3), (16, -12)]
shape('shore', shore, PINE, 2)
for i in range(26):
    x = rng.choice([rng.uniform(-9, -3.5), rng.uniform(3.5, 9)]); h = rng.uniform(0.8, 1.8); w = h * 0.32; zb = -2.3
    pts = [(x - 0.04, zb), (x - w, zb + h * 0.18)]
    for k in range(4):
        t = (k + 1) / 5
        pts += [(x - w * (1 - t) * 0.6, zb + h * t), (x - w * (1 - t) * 1.0, zb + h * (t - 0.02) + 0.05)]
    pts = pts[:-1] + [(x, zb + h)]
    rp = [(2 * x - px, pz) for px, pz in reversed(pts[1:-1])]
    shape(f'pine{i}', pts + rp + [(x + 0.04, zb)], PINE, 1.9)
# estrela cadente
SS = add_mat('ss', (0.8, 1.0, 0.95), 0.0)
keys(strength(SS), [(0, 0.0), (STAR - 1, 0.0), (STAR, 4.0), (STAR + 6, 2.0), (STAR + 9, 0.0)])
ss = stroke('ss', [(0, 0), (-1.6, 0.55)], SS, 0.012, 0)
for f, x, z in [(STAR, 4.5, 4.0), (STAR + 9, 0.5, 2.6)]:
    ss.location = scr(x, z, 12); ss.keyframe_insert('location', frame=f)
ss.rotation_euler = (0, 0, 0)
# coroa no estouro
CROWN = empty('crown', (0, 3.4 if not PORTRAIT else 4.2), 11)
for k in range(40):
    a = k / 40 * math.tau + 0.05 * math.sin(k * 2.3); w = 0.005 + 0.003 * (k % 2); L = 6 + 3 * ((k * 7) % 5) / 4
    m = add_mat(f'cr{k}', (0.2, 1.0, 0.6) if k % 3 else (0.7, 0.3, 1.0), 0.0)
    keys(strength(m), [(0, 0.0), (BOOM - 2, 0.0), (BOOM, 0.35), (BOOM + 10, 0.12), (N - 1, 0.07)])
    shape(f'crr{k}', [(0, 0), (math.cos(a - w) * L, math.sin(a - w) * L), (math.cos(a + w) * L, math.sin(a + w) * L)], m, 0, CROWN)
for f, sc, r in [(0, 0.2, 0.0), (BOOM - 2, 0.2, 0.0), (BOOM + 4, 1.0, 0.05), (N - 1, 1.15, 0.12)]:
    CROWN.scale = (sc,) * 3; CROWN.rotation_euler = (0, r, 0)
    CROWN.keyframe_insert('scale', frame=f); CROWN.keyframe_insert('rotation_euler', frame=f)
glow(scr, 'crownc', (0.6, 1.0, 0.85), 4, 10.8, [(0, 0.0), (BOOM - 2, 0.0), (BOOM, 0.8), (BOOM + 8, 0.3), (N - 1, 0.22)], 2.2, y=CROWN.location.z - 0.3)
glow(scr, 'flash', (0.5, 1.0, 0.8), 18, 0, [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 1, 0.08), (BOOM + 6, 0.02), (N - 1, 0.01)], 1.6)
burst(scr, 50, [(0.3, 1.0, 0.7), (0.8, 0.5, 1.0), (0.9, 1.0, 1.0)], BOOM, N - 1, dist=(3, 9), size=(0.015, 0.035), strength_=5.0, seed=12, origin=(0, CROWN.location.z - 0.3, 10.5), stretch=2.0)
camera_move(cam, [(0, 0.0), (BOOM, 1.0), (N - 1, 1.6)])
still_or_anim(s, OUT)
