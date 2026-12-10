"""
Monstro à Espreita (Sombras, lendária) — 2,3 s.
Fumaça viva rodopia no escuro, pares de olhos piscam pela névoa, dois olhos
enormes se abrem no centro, a fera dá o bote com a bocarra aberta e, no
impacto (≈70 %), um clarão violeta dispersa as sombras.
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 69; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.7, 0.07, 6.0))
rng = random.Random(13)
cam = camera((0, -12, 0), (0, 0, 0), lens=36 if PORTRAIT else 40, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
OPEN, LUNGE, BOOM = F(0.4), F(0.58), F(0.7)

sky, sky_em = backdrop(scr, 14, [(0, (0.03, 0.012, 0.05)), (0.6, (0.008, 0.003, 0.015)), (1, (0.0, 0.0, 0.0))], size=40)
keys(sky_em.inputs['Strength'], [(0, 0.8), (BOOM - 1, 0.5), (BOOM + 2, 2.2), (N - 1, 1.6)])

def smoke_mat(name, dark, rim, seed, alpha_keys, rim_keys, scale=1.6):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (seed * 2.3, seed * 1.1, 0)
    nt.links.new(tc.outputs['Object'], mp.inputs[0])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.noise_dimensions = '4D'; nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = 9; nz.inputs['Roughness'].default_value = 0.6; nz.inputs['Distortion'].default_value = 0.6
    keys(nz.inputs['W'], [(0, seed), (N - 1, seed + 0.9)]); nt.links.new(mp.outputs[0], nz.inputs['Vector'])
    gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'; nt.links.new(tc.outputs['Object'], gr.inputs[0])
    a1 = nt.nodes.new('ShaderNodeMapRange'); a1.inputs['From Min'].default_value = 0.42; a1.inputs['From Max'].default_value = 0.62
    nt.links.new(nz.outputs['Fac'], a1.inputs['Value'])
    gp = nt.nodes.new('ShaderNodeMath'); gp.operation = 'POWER'; gp.inputs[1].default_value = 1.8; nt.links.new(gr.outputs[1], gp.inputs[0])
    al = nt.nodes.new('ShaderNodeMath'); al.operation = 'MULTIPLY'; nt.links.new(a1.outputs[0], al.inputs[0]); nt.links.new(gp.outputs[0], al.inputs[1])
    ak = nt.nodes.new('ShaderNodeValue'); keys(ak.outputs[0], alpha_keys)
    ac = nt.nodes.new('ShaderNodeMath'); ac.operation = 'MULTIPLY'; ac.use_clamp = True; nt.links.new(al.outputs[0], ac.inputs[0]); nt.links.new(ak.outputs[0], ac.inputs[1])
    # borda fina acende em violeta (luz atrás da fumaça)
    ed = nt.nodes.new('ShaderNodeMapRange'); ed.inputs['From Min'].default_value = 0.42; ed.inputs['From Max'].default_value = 0.5
    nt.links.new(nz.outputs['Fac'], ed.inputs['Value'])
    inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0; nt.links.new(ed.outputs[0], inv.inputs[1])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*dark, 1); mx.inputs[7].default_value = (*rim, 1)
    rk = nt.nodes.new('ShaderNodeValue'); keys(rk.outputs[0], rim_keys)
    rm = nt.nodes.new('ShaderNodeMath'); rm.operation = 'MULTIPLY'; rm.use_clamp = True; nt.links.new(inv.outputs[0], rm.inputs[0]); nt.links.new(rk.outputs[0], rm.inputs[1])
    nt.links.new(rm.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[2], em.inputs['Color'])
    sh = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(ac.outputs[0], sh.inputs[0])
    nt.links.new(tr.outputs[0], sh.inputs[1]); nt.links.new(em.outputs[0], sh.inputs[2]); nt.links.new(sh.outputs[0], o.inputs[0])
    m.blend_method = 'BLEND'; m.shadow_method = 'NONE'
    return m

# camadas de fumaça viva: giram devagar em volta do centro e, no clarão, são varridas para fora
smokes = []
for i in range(14):
    depth = 9 - i * 0.9
    ang = rng.uniform(0, math.tau); rad = rng.uniform(1.0, 5.5)
    x, y = math.cos(ang) * rad, math.sin(ang) * rad * 0.7
    size = rng.uniform(4.5, 7.5)
    rim = (0.35, 0.12, 0.6) if i % 3 else (0.12, 0.3, 0.35)
    m = smoke_mat(f'sm{i}', (0.006, 0.003, 0.012), rim, i * 0.77,
                  [(0, 1.6), (BOOM, 1.6), (BOOM + 7, 0.0)], [(0, 0.18), (OPEN, 0.32), (LUNGE, 0.6), (BOOM, 1.0), (BOOM + 4, 0.0)])
    ob = card(scr, f'sm{i}', m, x, y, depth, size, size * 0.75)
    spin = rng.uniform(0.25, 0.5) * (1 if i % 2 else -1)
    pts = []
    for f in range(0, BOOM + 1, 4):
        a = ang + spin * f / FPS
        pts.append((f, scr(math.cos(a) * rad, math.sin(a) * rad * 0.7, depth)))
    a = ang + spin * BOOM / FPS
    pts.append((BOOM + 8, scr(math.cos(a) * (rad + 9), math.sin(a) * (rad + 9) * 0.7, depth)))
    anim_loc(ob, pts)

def eye_shape(w, h, n=40):
    pts = []
    for i in range(n):
        t = math.tau * i / n
        pts.append((math.cos(t) * w, math.sin(t) * h * abs(math.sin(t)) ** 0.25))
    return pts

# pares de olhos na névoa: aparecem, piscam, somem
EYE = add_mat('eyey', (1.0, 0.62, 0.1), 0.0)
eyes_small = []
for k in range(9):
    t0 = rng.randint(4, OPEN + 6); dur = rng.randint(10, 18)
    x = rng.choice([-1, 1]) * rng.uniform(2.0, 6.5); y = rng.uniform(-3.5, 3.5); d = rng.uniform(2, 8)
    sc = rng.uniform(0.6, 1.1)
    root = empty(f'pe{k}', (x, y), d)
    col = [(1.0, 0.55, 0.08), (0.9, 0.12, 0.08), (0.45, 1.0, 0.4)][k % 3]
    m = add_mat(f'pe{k}', col, 0.0)
    for sx in (-1, 1):
        e = shape(f'pe{k}{sx}', eye_shape(0.17 * sc, 0.08 * sc), m, 0, root, loc=(sx * 0.32 * sc, 0))
        p = shape(f'pp{k}{sx}', [(-0.018, -0.07), (0.018, -0.07), (0.018, 0.07), (-0.018, 0.07)], emit_mat(f'pp{k}{sx}', (0, 0, 0)), -0.01, root, loc=(sx * 0.32 * sc, 0))
    keys(strength(m), [(0, 0.0), (t0, 0.0), (t0 + 3, 6.0), (t0 + dur - 3, 6.0), (t0 + dur, 0.0)])
    # piscada
    bl = t0 + dur // 2
    for f, v in [(t0, 0.0), (t0 + 3, 1.0), (bl - 1, 1.0), (bl, 0.1), (bl + 1, 1.0), (t0 + dur, 1.0)]:
        root.scale = (1, 1, v); root.keyframe_insert('scale', frame=f)
    glow(scr, f'peg{k}', col, 1.0 * sc, d + 0.05, [(0, 0.0), (t0, 0.0), (t0 + 3, 0.35), (t0 + dur - 3, 0.35), (t0 + dur, 0.0)], 2.4, x=x, y=y)

# a fera
beast = empty('beast', (0, 0), 7)
BODY = emit_mat('bdy', (0.004, 0.002, 0.008), 1.0)
RIM = add_mat('rim', (0.55, 0.2, 0.95), 0.0)
keys(strength(RIM), [(0, 0.0), (OPEN - 4, 0.0), (OPEN + 4, 1.6), (LUNGE, 3.0), (BOOM, 6.0), (BOOM + 3, 0.0)])
head = []
for i in range(64):
    t = math.tau * i / 64; r = 3.0 + 0.2 * math.sin(t * 7) + 0.1 * math.sin(t * 13 + 1) + (0.45 * abs(math.sin(t * 11)) ** 3 if math.sin(t) > -0.2 else 0.0)
    # chifres
    for hc in (math.radians(60), math.radians(120)):
        dd = abs(math.atan2(math.sin(t - hc), math.cos(t - hc)))
        if dd < 0.18: r += (0.18 - dd) / 0.18 * 2.2
    head.append((math.cos(t) * r * 1.15, math.sin(t) * r * 0.85 + 0.6))
shape('head', head, BODY, 0.2, beast)
stroke('headrim', head + [head[0]], RIM, 0.05, 0.15, beast)
# olhos grandes
BIG = add_mat('big', (1.0, 0.55, 0.06), 0.0)
keys(strength(BIG), [(0, 0.0), (OPEN - 3, 0.0), (OPEN, 9.0), (OPEN + 3, 5.0), (LUNGE, 7.0), (BOOM, 14.0), (BOOM + 3, 0.0)])
for sx in (-1, 1):
    er = empty(f'eye{sx}', (sx * 1.35, 1.35), -0.05, beast); er.rotation_euler = (0, -sx * 0.28, 0)
    shape(f'big{sx}', eye_shape(0.72, 0.36, 60), BIG, 0, er)
    shape(f'slit{sx}', [(0, -0.33), (0.07, 0), (0, 0.33), (-0.07, 0)], emit_mat(f'slit{sx}', (0.0, 0.0, 0.0)), -0.02, er)
    for f, v in [(0, 0.0), (OPEN - 3, 0.0), (OPEN, 1.0), (OPEN + 6, 1.0), (OPEN + 7, 0.1), (OPEN + 8, 1.0), (LUNGE - 2, 1.0), (LUNGE, 0.55), (BOOM, 0.7)]:
        er.scale = (1, 1, v); er.keyframe_insert('scale', frame=f)
glow(scr, 'bigg', (1.0, 0.45, 0.05), 4.0, 6.9, [(0, 0.0), (OPEN - 3, 0.0), (OPEN, 0.5), (LUNGE, 0.4), (BOOM, 0.0)], 2.2, y=1.35)
# bocarra: mandíbula desce, interior vermelho, dentes
MOUTH = add_mat('mouth', (0.55, 0.02, 0.05), 0.0)
keys(strength(MOUTH), [(0, 0.0), (LUNGE - 6, 0.0), (LUNGE, 1.6), (BOOM, 2.4), (BOOM + 3, 0.0)])
mouth = [(math.cos(math.pi + math.pi * i / 30) * 2.2, -0.4 + math.sin(math.pi + math.pi * i / 30) * 1.6) for i in range(31)]
mo = shape('mouthin', mouth + [(2.2, -0.4)], MOUTH, 0.1, beast)
TEETH = emit_mat('teeth', (0.85, 0.8, 0.72), 1.0)
upper = empty('upper', (0, -0.4), 0.0, beast); lower = empty('lower', (0, -0.4), 0.0, beast)
for i in range(11):
    x = -2.0 + i * 0.4; L = 0.55 if i in (2, 8) else 0.32
    shape(f'tu{i}', [(x - 0.15, 0), (x + 0.15, 0), (x, -L)], TEETH, -0.02, upper)
    x2 = -1.8 + i * 0.36
    if i < 11: shape(f'tl{i}', [(x2 - 0.14, 0), (x2, L * 0.9), (x2 + 0.14, 0)], TEETH, -0.02, lower)
jaw = shape('jaw', [(-2.4, 0), (2.4, 0), (1.8, -1.4), (0, -1.9), (-1.8, -1.4)], BODY, -0.01, lower)
stroke('jawrim', [(-2.4, 0), (-1.8, -1.4), (0, -1.9), (1.8, -1.4), (2.4, 0)], RIM, 0.045, -0.03, lower)
for f, z in [(0, -0.4), (LUNGE - 6, -0.4), (LUNGE, -2.0), (BOOM, -2.3)]:
    lower.location = (0, 0, z); lower.keyframe_insert('location', frame=f)
for f, v in [(0, 0.0), (LUNGE - 7, 0.0), (LUNGE - 5, 1.0)]:
    mo.scale = (1, 1, v); mo.keyframe_insert('scale', frame=f)
    upper.scale = (v, v, v); upper.keyframe_insert('scale', frame=f); lower.scale = (v, v, v); lower.keyframe_insert('scale', frame=f)
# aproximação e bote
for f, d, sc in [(0, 10, 0.55), (OPEN, 8, 0.7), (LUNGE - 6, 6.5, 0.8), (LUNGE, 5, 0.95), (BOOM, -4, 1.7), (N - 1, -9, 2.2)]:
    beast.location = (0, d, -0.3); beast.scale = (sc, sc, sc)
    beast.keyframe_insert('location', frame=f); beast.keyframe_insert('scale', frame=f)
for fc in beast.animation_data.action.fcurves:
    for kp in fc.keyframe_points:
        if kp.co[0] == LUNGE: kp.interpolation = 'QUAD'; kp.easing = 'EASE_IN'
# some no clarão
beast.hide_render = False; beast.keyframe_insert('hide_render', frame=BOOM)
for ch in beast.children_recursive:
    ch.hide_render = False; ch.keyframe_insert('hide_render', frame=BOOM); ch.hide_render = True; ch.keyframe_insert('hide_render', frame=BOOM + 1)

# clarão que dispersa as sombras
glow(scr, 'flash', (0.75, 0.55, 1.0), 16, 1, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 1.3), (BOOM + 3, 0.35), (N - 1, 0.1)], 1.5)
glow(scr, 'core', (1.0, 0.85, 1.0), 4, 0.5, [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 2.0), (BOOM + 6, 0.2), (N - 1, 0.0)], 2.4)
shockwave(scr, (0.7, 0.45, 1.0), BOOM, BOOM + 12, 0.5, 12, 3.0, 0.035, 0.4)
shockwave(scr, (0.35, 0.9, 1.0), BOOM + 2, BOOM + 16, 0.4, 9, 3.0, 0.03, 0.6)
burst(scr, 70, [(0.8, 0.6, 1.0), (1.0, 0.8, 0.4), (0.5, 0.9, 1.0)], BOOM, N - 1, dist=(4, 11), size=(0.02, 0.05), strength_=5.0, seed=4, stretch=3.0)
# raios de luz atravessando a fumaça
for i in range(14):
    a = i / 14 * math.tau + rng.uniform(-0.1, 0.1); L = rng.uniform(10, 16)
    ob = mesh_obj(f'ray{i}', [(0, 0, 0), (math.cos(a - 0.04) * L, 0, math.sin(a - 0.018) * L), (math.cos(a + 0.018) * L, 0, math.sin(a + 0.018) * L)], [(0, 1, 2)])
    ob.location = (0, 1.5, 0)
    m = add_mat(f'ray{i}', (0.7, 0.55, 1.0), 0.0); ob.data.materials.append(m)
    keys(strength(m), [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 1, rng.uniform(0.35, 0.6)), (N - 1, 0.0)])
    for f, r_ in [(BOOM, 0.0), (N - 1, 0.6)]:
        ob.rotation_euler = (0, r_ * (1 if i % 2 else -1) * 0.2, 0); ob.keyframe_insert('rotation_euler', frame=f)

camera_move(cam, [(0, 0.0), (LUNGE, 1.0), (BOOM, 0.6), (N - 1, 1.4)], shake=(LUNGE - 2, BOOM + 10, 0.16))
still_or_anim(s, OUT)
