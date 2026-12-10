"""
Tempestade (Selva, épica) — 2,2 s.
Nuvens pesadas rolam sobre a mata, a chuva cai em diagonal, relâmpagos
acendem o céu por dentro; no fim as nuvens se abrem e a luz dourada volta.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 66; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.9, 0.08, 6.5))
rng = random.Random(31)
cam = camera((0, -12, -0.6), (0, 0, 0.6), lens=55 if PORTRAIT else 45, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.6))
B1, B2, B3 = F(0.24), F(0.42), F(0.6)      # relâmpagos
PART = F(0.68)                             # as nuvens se abrem

# flash global (o céu inteiro acende junto com os relâmpagos)
flash = []
def flashes(base, peak, decay=4):
    k = [(0, base)]
    for b, p in [(B1, peak * 0.6), (B2, peak * 0.8), (B3, peak)]:
        k += [(b - 1, base), (b, base + p), (b + 1, base + p * 0.35), (b + 2, base + p * 0.8), (b + decay, base)]
    return k

sky, sky_em = backdrop(scr, 16, [(0, (0.05, 0.07, 0.11)), (0.5, (0.02, 0.03, 0.05)), (1, (0.005, 0.008, 0.015))], size=40, center=(0, 3))
keys(sky_em.inputs['Strength'], flashes(1.0, 2.0) + [(PART, 1.0), (F(0.85), 1.6), (N - 1, 1.9)])
# atrás das nuvens: céu dourado que aparece quando elas se abrem
gold = glow(scr, 'goldsky', (1.0, 0.72, 0.35), 14, 12, [(0, 0.0), (PART - 2, 0.0), (F(0.85), 0.55), (N - 1, 0.7)], 1.8, y=4)

def cloud_mat(name, dark, lit, seed, bright_keys, scale=1.4):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (seed * 3.1, seed * 1.7, 0)
    nt.links.new(tc.outputs['Object'], mp.inputs[0])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.noise_dimensions = '4D'; nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = 10; nz.inputs['Roughness'].default_value = 0.62; nz.inputs['Distortion'].default_value = 0.25
    keys(nz.inputs['W'], [(0, seed), (N - 1, seed + 0.45)]); nt.links.new(mp.outputs[0], nz.inputs['Vector'])
    gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'; nt.links.new(tc.outputs['Object'], gr.inputs[0])
    a1 = nt.nodes.new('ShaderNodeMapRange'); a1.inputs['From Min'].default_value = 0.4; a1.inputs['From Max'].default_value = 0.6
    nt.links.new(nz.outputs['Fac'], a1.inputs['Value'])
    gp = nt.nodes.new('ShaderNodeMath'); gp.operation = 'POWER'; gp.inputs[1].default_value = 2.2; nt.links.new(gr.outputs[1], gp.inputs[0])
    al = nt.nodes.new('ShaderNodeMath'); al.operation = 'MULTIPLY'; nt.links.new(a1.outputs[0], al.inputs[0]); nt.links.new(gp.outputs[0], al.inputs[1])
    ac = nt.nodes.new('ShaderNodeMath'); ac.operation = 'MULTIPLY'; ac.inputs[1].default_value = 1.6; ac.use_clamp = True; nt.links.new(al.outputs[0], ac.inputs[0])
    # cor: miolo escuro, bordas finas mais claras (luz atravessando)
    cr = nt.nodes.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
    el[0].position, el[0].color = 0.0, (*lit, 1); el[1].position, el[1].color = 1.0, (*dark, 1)
    e = el.new(0.35); e.color = (*[d * 1.6 for d in dark], 1)
    nt.links.new(ac.outputs[0], cr.inputs[0])
    br = nt.nodes.new('ShaderNodeValue'); keys(br.outputs[0], bright_keys)
    nt.links.new(cr.outputs[0], em.inputs['Color']); nt.links.new(br.outputs[0], em.inputs['Strength'])
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(ac.outputs[0], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'
    return m

# camadas de nuvem (de trás para frente); cada uma rola e, no fim, abre para os lados
for i in range(9):
    depth = 10 - i * 1.1
    x = rng.uniform(-6, 6); y = rng.uniform(0.5, 4.5) - i * 0.15
    size = rng.uniform(5, 8)
    lit = (0.5, 0.55, 0.65) if i % 2 else (0.42, 0.46, 0.58)
    dark = (0.04, 0.05, 0.07) if i > 4 else (0.06, 0.07, 0.1)
    m = cloud_mat(f'cl{i}', dark, lit, i * 1.3, flashes(1.0, 2.6, 5) + [(PART, 1.0), (F(0.88), 1.8)])
    ob = card(scr, f'cl{i}', m, x, y, depth, size, size * 0.6)
    side = -1 if x < 0 else 1
    drift = rng.uniform(0.6, 1.2) * (1 if i % 2 else -1)
    anim_loc(ob, [(0, scr(x, y, depth)), (PART, scr(x + drift, y - 0.2, depth)),
                  (N - 1, scr(x + drift + side * 9, y + 2.5, depth))])

# mata: silhueta de copas no pé da tela
def canopy(depth, y, color, seed, k=1.0):
    r = random.Random(seed)
    for j in range(22):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=r.uniform(0.7, 1.5) * k)
        ob = bpy.context.active_object
        ob.location = scr(-12 + j * 1.15 + r.uniform(-0.3, 0.3), y + r.uniform(-0.4, 0.5), depth)
        ob.data.materials.append(m_can[color])
m_can = {'far': emit_mat('canfar', (0.02, 0.035, 0.035), 1.0), 'near': emit_mat('cannear', (0.004, 0.01, 0.01), 1.0)}
canopy(7, -4.2, 'far', 5, 1.2); canopy(3, -4.6, 'near', 6, 1.0)

# chuva diagonal
rain_m = add_mat('rain', (0.7, 0.78, 0.9), 0.9)
for i in range(160):
    bpy.ops.mesh.primitive_cylinder_add(vertices=4, radius=0.006, depth=rng.uniform(0.5, 0.9))
    ob = bpy.context.active_object; ob.data.materials.append(rain_m)
    x0 = rng.uniform(-12, 12); y0 = rng.uniform(-6, 9); dep = rng.uniform(-2, 6); ph = rng.uniform(0, 1)
    tilt = Vector((0.35, 0, -1)).normalized()
    ob.rotation_euler = tilt.to_track_quat('Z', 'Y').to_euler()
    for f in range(0, N, 2):
        t = (f / (N - 1) * 2.2 + ph) % 1.0
        p = scr(x0 + t * 4.5, y0 - t * 13, dep)
        ob.location = p; ob.keyframe_insert('location', frame=f)
    for kf in ob.animation_data.action.fcurves:
        for kp in kf.keyframe_points: kp.interpolation = 'LINEAR'
keys(strength(rain_m), [(0, 0.8), (PART, 0.8), (F(0.85), 0.1), (N - 1, 0.0)])

# relâmpagos com galhos
def bolt(x0, y0, x1, y1, depth, seed, t, w=0.025, power=8.0, branches=3):
    r = random.Random(seed)
    def path(a, b, n, jit):
        pts = [a]
        for k in range(1, n):
            u = k / n; p = a.lerp(b, u)
            p += Vector((r.uniform(-1, 1) * jit, r.uniform(-1, 1) * jit * 0.3, 0))
            pts.append(p)
        pts.append(b); return pts
    A, B = Vector((x0, y0, 0)), Vector((x1, y1, 0))
    paths = [(path(A, B, 14, 0.55), w)]
    main = paths[0][0]
    for k in range(branches):
        i0 = r.randint(3, 9); p0 = main[i0]
        end = p0 + Vector((r.uniform(-3, 3), -r.uniform(1.5, 3.5), 0))
        paths.append((path(p0, end, 7, 0.4), w * 0.55))
    m = add_mat(f'bolt{seed}', (0.85, 0.9, 1.0), 0.0)
    for pts, ww in paths:
        cu = bpy.data.curves.new('bolt', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = ww
        sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
        for pt, v in zip(sp.points, pts): pt.co = (*scr(v.x, v.y, depth), 1)
        ob = link(bpy.data.objects.new('bolt', cu)); cu.materials.append(m)
    keys(strength(m), [(0, 0.0), (t - 1, 0.0), (t, power), (t + 1, power * 0.25), (t + 2, power), (t + 4, 0.0)])
    const_before([m], t)
    glow(scr, f'boltglow{seed}', (0.6, 0.7, 1.0), 5, depth + 0.5, [(0, 0.0), (t - 1, 0.0), (t, 1.2), (t + 1, 0.4), (t + 2, 1.0), (t + 5, 0.0)], 1.6, x=(x0 + x1) / 2, y=(y0 + y1) / 2)

bolt(-4.5, 6, -2.5, -1.5, 5, 1, B1, power=5)
bolt(5, 6.5, 3, -0.5, 4, 2, B2, power=6)
bolt(0.6, 7, -0.4, -3.8, 2, 3, B3, w=0.04, power=10, branches=5)

# luz que volta: raios de sol atravessando as nuvens
ray_root = bpy.data.objects.new('rays', None); link(ray_root); ray_root.location = scr(0, 5.5, 8); scr.face(ray_root)
for i in range(9):
    a = math.radians(-120 + i * 7.5 + rng.uniform(-2, 2))
    L = rng.uniform(14, 18); w0 = rng.uniform(0.15, 0.45)
    ob = mesh_obj(f'ray{i}', [(0, 0, 0), (math.cos(a - 0.03) * L, math.sin(a - 0.03) * L, 0), (math.cos(a + 0.03) * L, math.sin(a + 0.03) * L, 0)], [(0, 1, 2)])
    ob.parent = ray_root
    m, g = billboard_mat(f'ray{i}', (1.0, 0.78, 0.42), strength_=0.0)
    ob.data.materials.append(m)
    keys(g.inputs[1], [(0, 0.0), (PART, 0.0), (F(0.82), rng.uniform(0.7, 1.1)), (N - 1, rng.uniform(0.9, 1.3))])
    ob.scale = (1, 1, 1)
glow(scr, 'sun', (1.0, 0.85, 0.55), 3.5, 9, [(0, 0.0), (PART, 0.0), (F(0.82), 1.2), (N - 1, 1.5)], 2.2, y=5.5)

camera_move(cam, [(0, 0.0), (B3, 1.2), (N - 1, 2.2)], shake=(B3, B3 + 9, 0.14))
still_or_anim(s, OUT)
