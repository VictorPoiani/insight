"""
Mergulho Abissal (Oceano, lendária) — 2,4 s.
A câmera afunda: raios de sol e bolhas na superfície, um cardume prateado passa,
tudo escurece; águas-vivas piscam no breu e (≈70 %) uma cascata de
bioluminescência acende o abismo num anel de luz.
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 72; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.75, 0.07, 6.5))
rng = random.Random(4000)
cam = camera((0, -12, 0.0), (0, 0, 0.0), lens=48 if PORTRAIT else 40, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.0))
D0, D1, BOOM = F(0.05), F(0.56), F(0.7)
DEEP = 15.0                       # quanto a câmera desce

WORLD = empty('world', (0, 0), 0)
for f in range(0, N, 1):
    t = 0 if f < D0 else min(1, (f - D0) / (D1 - D0)); u = t * t * (3 - 2 * t)
    WORLD.location.z = DEEP * u + (0.25 * (f - D1) / (N - D1) if f > D1 else 0); WORLD.keyframe_insert('location', index=2, frame=f)
# fundo: gradiente vertical preso ao mundo (azul claro em cima, breu embaixo)
m = bpy.data.materials.new('water'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ')
nt.links.new(tc.outputs['Object'], sp.inputs[0]); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1; mr.inputs['From Max'].default_value = 1
nt.links.new(sp.outputs['Y'], mr.inputs['Value']); cr = nt.nodes.new('ShaderNodeValToRGB'); el = cr.color_ramp.elements
el[0].position, el[0].color = 0.0, (0.0, 0.002, 0.006, 1); el[1].position, el[1].color = 1.0, (0.25, 0.65, 0.85, 1)
for p, c in [(0.4, (0.0, 0.006, 0.02)), (0.62, (0.0, 0.05, 0.12)), (0.82, (0.04, 0.25, 0.45))]:
    e = el.new(p); e.color = (*c, 1)
nt.links.new(mr.outputs[0], cr.inputs[0]); nt.links.new(cr.outputs[0], em.inputs['Color']); nt.links.new(em.outputs[0], o.inputs[0])
EMS = em.inputs['Strength']; keys(EMS, [(0, 1.0), (BOOM - 1, 1.0), (BOOM + 1, 1.6), (BOOM + 10, 1.2), (N - 1, 1.15)])
bg = plane('bg'); bg.location = (0, 18, -DEEP / 2 + 1); bg.scale = (40, 1, 1); bg.rotation_euler = (math.pi / 2, 0, 0)
bg.scale = (40, 26, 1); bg.data.materials.append(m); bg.parent = WORLD
# superfície: brilho ondulante e raios de sol
glow(scr, 'surf', (0.6, 0.9, 1.0), 14, 16, [(0, 0.8), (N - 1, 0.8)], 1.8, y=7).parent = WORLD
RAYS = empty('rays', (0, 7.5), 9, WORLD)
for k in range(12):
    ph = rng.uniform(0, 6)
    x = -9 + k * 1.6 + rng.uniform(-0.4, 0.4); w = rng.uniform(0.15, 0.45); a = rng.uniform(-0.25, 0.1)
    SEG = 10
    for j in range(SEG):
        u0, u1 = j / SEG, (j + 1) / SEG; fade = (1 - (u0 + u1) / 2) ** 1.6
        rm = add_mat(f'ray{k}_{j}', (0.7, 0.95, 1.0), 0.0)
        keys(strength(rm), [(f, fade * (0.07 + 0.04 * math.sin(f * 0.3 + ph))) for f in range(0, N, 4)])
        L = lambda u, sgn: (x + sgn * (w * 0.3 + (w - w * 0.3) * u) + a * 14 * u, -14 * u)
        shape(f'ray{k}_{j}', [L(u0, -1), L(u0, 1), L(u1, 1), L(u1, -1)], rm, 0, RAYS)
# bolhas subindo perto da superfície
BUB = add_mat('bub', (0.75, 0.95, 1.0), 1.2)
for i in range(60):
    r = rng.uniform(0.02, 0.07); x = rng.uniform(-7, 7); z0 = rng.uniform(-6, 3); d = rng.uniform(-3, 5); sp_ = rng.uniform(0.08, 0.2); ph = rng.uniform(0, 6)
    bb = stroke(f'bub{i}', circle_pts(0, 0, r, 14), BUB, 0.006, 0, None, cyclic=True); bb.parent = WORLD
    for f in range(0, N, 2):
        bb.location = (x + 0.12 * math.sin(f * 0.4 + ph), d, z0 + sp_ * f); bb.keyframe_insert('location', frame=f)
# neve marinha (ao longo de toda a descida)
SNOW = add_mat('snow', (0.6, 0.8, 0.9), 0.7)
for i in range(200):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.008, 0.02)); p = bpy.context.active_object; p.data.materials.append(SNOW); p.parent = WORLD
    p.location = (rng.uniform(-9, 9), rng.uniform(-5, 8), rng.uniform(-DEEP - 5, 3))
    p.keyframe_insert('location', frame=0); p.location.z -= rng.uniform(0.3, 0.8); p.location.x += rng.uniform(-0.3, 0.3); p.keyframe_insert('location', frame=N - 1)
# cardume prateado (meio do caminho)
FISH = emit_mat('fish', (0.35, 0.55, 0.65), 1.0); FISHD = emit_mat('fishd', (0.04, 0.09, 0.14), 1.0)
def fish(name, mat, parent):
    root = empty(name, (0, 0), 0, parent)
    body = [(0.5, 0), (0.3, 0.12), (0.0, 0.14), (-0.3, 0.07), (-0.42, 0.0), (-0.3, -0.07), (0.0, -0.12), (0.3, -0.1)]
    shape(name + 'b', body, mat, 0, root); shape(name + 't', [(-0.38, 0), (-0.62, 0.16), (-0.56, 0), (-0.62, -0.16)], mat, 0, root)
    return root
SCH = empty('school', (0, -6.5), 1.5, WORLD)
for i in range(46):
    fx, fz, fd = rng.gauss(0, 1.6), rng.gauss(0, 0.8), rng.uniform(-1.5, 2.5)
    fsh = fish(f'f{i}', FISH if fd < 0.8 else FISHD, SCH); sc = rng.uniform(0.35, 0.6); ph = rng.uniform(0, 6)
    for f in range(0, N, 2):
        fsh.location = (fx + 0.08 * math.sin(f * 0.5 + ph), fd, fz + 0.06 * math.sin(f * 0.7 + ph)); fsh.scale = (sc, sc, sc * (1 + 0.1 * math.sin(f * 1.4 + ph)))
        fsh.keyframe_insert('location', frame=f); fsh.keyframe_insert('scale', frame=f)
for f, x in [(0, 9.0), (N - 1, -11.0)]:
    SCH.location.x = x; SCH.keyframe_insert('location', index=0, frame=f)
# rochas do abismo nas laterais
ROCK = emit_mat('rock', (0.003, 0.008, 0.014))
for sx in (-1, 1):
    pts = [(sx * 16, -DEEP - 12)] + [(sx * (6.2 + 1.2 * math.sin(i * 0.7) + 0.5 * math.sin(i * 2.1)), -DEEP - 12 + i * 0.6) for i in range(30)] + [(sx * 16, -DEEP + 6)]
    shape(f'rock{sx}', pts, ROCK, 6, WORLD)

# ---------- águas-vivas ----------
JC = [(0.2, 0.9, 1.0), (0.9, 0.3, 1.0), (0.3, 1.0, 0.7), (0.5, 0.6, 1.0)]
JELLY = []
for k, (x, z, d, sc) in enumerate([(-3.2, -DEEP + 0.8, 3.0, 1.0), (2.8, -DEEP + 1.6, 4.0, 0.8), (0.2, -DEEP - 0.4, 1.5, 1.25), (-5.6, -DEEP + 2.4, 5.5, 0.6), (5.4, -DEEP - 0.6, 4.5, 0.7), (-1.6, -DEEP + 2.6, 6.5, 0.5), (3.9, -DEEP + 3.2, 7.0, 0.45)]):
    if PORTRAIT: x *= 0.6
    col = JC[k % 4]; root = empty(f'j{k}', (x, z), d, WORLD); root.scale = (sc,) * 3
    t_on = BOOM - 14 + k * 2 if k < 3 else BOOM + (k - 3)
    bm = add_mat(f'jb{k}', col, 0.0); rm_ = add_mat(f'jr{k}', tuple(min(1, c * 0.6 + 0.4) for c in col), 0.0); tm = add_mat(f'jt{k}', col, 0.0)
    pulse = [(0, 0.0), (t_on - 1, 0.0), (t_on, 0.9), (t_on + 4, 0.35)]
    pulse += [(BOOM, 2.2), (BOOM + 4, 1.0)] + [(f, 0.9 + 0.4 * math.sin(f * 0.6 + k)) for f in range(BOOM + 6, N, 3)]
    pulse = sorted({f: v for f, v in pulse}.items())
    keys(strength(bm), [(f, v * 0.45) for f, v in pulse]); keys(strength(rm_), pulse); keys(strength(tm), [(f, v * 0.6) for f, v in pulse])
    bell = empty(f'jbell{k}', (0, 0), 0, root)
    dome = [(math.cos(a) * 0.8, math.sin(a) * 0.62) for a in [i / 30 * math.pi for i in range(31)]] + [(-0.8 + i * 0.16, -0.06 * (i % 2)) for i in range(11)]
    shape(f'jd{k}', dome, bm, 0, bell)
    stroke(f'jrim{k}', [(math.cos(a) * 0.8, math.sin(a) * 0.62) for a in [i / 30 * math.pi for i in range(31)]], rm_, 0.022, -0.01, bell)
    stroke(f'jin{k}', [(math.cos(a) * 0.38, 0.12 + math.sin(a) * 0.3) for a in [i / 20 * math.pi for i in range(21)]], rm_, 0.012, -0.012, bell)
    for t in range(7):
        tx = -0.6 + t * 0.2; L = rng.uniform(1.1, 1.9); ph = rng.uniform(0, 6)
        tn = stroke(f'jt{k}_{t}', [(tx + 0.12 * math.sin(i * 0.9 + ph) * i / 8, -0.05 - L * i / 8) for i in range(9)], tm, 0.008, 0.01, root, smooth=True)
        for f in range(0, N, 3):
            tn.rotation_euler = (0, 0.12 * math.sin(f * 0.3 + ph), 0); tn.keyframe_insert('rotation_euler', frame=f)
    for f in range(0, N, 2):
        c_ = 1 + 0.12 * math.sin(f * 0.45 + k)
        bell.scale = (c_, 1, 2 - c_); bell.keyframe_insert('scale', frame=f)
        root.location.z = z + 0.15 * math.sin(f * 0.15 + k); root.keyframe_insert('location', index=2, frame=f)
    glow(scr, f'jg{k}', col, 2.4 * sc, 0, [(f, v * 0.25) for f, v in pulse], 2.2).parent = root
    JELLY.append(root)
# cascata: plâncton que acende em onda a partir do centro
PL = [add_mat(f'pl{i}', c, 0.0) for i, c in enumerate([(0.2, 0.95, 1.0), (0.4, 1.0, 0.8), (0.7, 0.5, 1.0)])]
for ring in range(8):
    t_r = BOOM + ring * 1
    for m_ in PL:
        pass
for i in range(260):
    a = rng.uniform(0, math.tau); r = rng.uniform(0.3, 10); x = math.cos(a) * r; z = -DEEP + math.sin(a) * r * 0.6
    t_on = BOOM + int(r * 1.2)
    m_ = add_mat(f'plk{i}', JC[i % 4], 0.0)
    keys(strength(m_), [(0, 0.0), (t_on - 1, 0.0), (t_on, 7.0), (t_on + 3, 2.5), (N - 1, 1.2 + 0.8 * math.sin(i))])
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.012, 0.03), location=(x, rng.uniform(-2, 7), z)); p = bpy.context.active_object
    p.data.materials.append(m_); p.parent = WORLD
glow(scr, 'abyssflash', (0.3, 0.9, 1.0), 14, 2, [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 1, 0.35), (BOOM + 8, 0.1), (N - 1, 0.06)], 1.8, y=0)
shockwave(scr, (0.3, 1.0, 0.9), BOOM, BOOM + 16, 0.6, 13, 0.45, 0.018, 2.0)
shockwave(scr, (0.7, 0.4, 1.0), BOOM + 3, BOOM + 18, 0.6, 10, 0.3, 0.012, 2.5)
camera_move(cam, [(0, 0.0), (D1, 0.6), (BOOM, 1.0), (N - 1, 1.8)], shake=(BOOM, BOOM + 6, 0.04))
still_or_anim(s, OUT)
