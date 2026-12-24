"""
Corte de Anime (Anime, épica) — 1,7 s.
Linhas de foco piscam no preto; três painéis diagonais entram em sequência
(olho em close, onomatopeia com linhas de velocidade, punho de energia); quadro
de impacto em negativo e (≈70 %) estouro com retícula e o carimbo 見参 batendo.
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import *

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 51; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(1.0, 0.05, 5.0))
rng = random.Random(3)
cam = ortho_cam(PORTRAIT, land_w=16, port_h=13)
P1, P2, P3, IMPACT, BOOM = F(0.06), F(0.2), F(0.34), F(0.6), F(0.7)
CJK = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
SANS = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

M = {k: emit_mat(k, c, 1.0) for k, c in dict(black=(0.0, 0.0, 0.0), white=(0.95, 0.95, 0.95), paper=(0.9, 0.87, 0.8), red=(0.75, 0.02, 0.03),
                                               orange=(1.0, 0.3, 0.02), blue=(0.02, 0.12, 0.5), sky=(0.2, 0.55, 1.0), iris=(0.05, 0.35, 0.8),
                                               iris2=(0.3, 0.8, 1.0), skin=(0.95, 0.7, 0.55), gold=(1.0, 0.7, 0.1)).items()}
def show(ob, pairs):
    for f, v in pairs:
        ob.hide_render = not v; ob.keyframe_insert('hide_render', frame=f)
        for ch in ob.children_recursive:
            ch.hide_render = not v; ch.keyframe_insert('hide_render', frame=f)

shape('bg', [(-30, -30), (30, -30), (30, 30), (-30, 30)], M['black'], 40)

def focus_lines(name, n, depth, mat, seed, r0=2.5, r1=20, w=(0.02, 0.09)):
    r = random.Random(seed); root = empty(name, (0, 0), depth)
    for i in range(n):
        a = r.uniform(0, math.tau); ww = r.uniform(*w); rr = r0 * r.uniform(0.8, 1.6)
        pts = [(math.cos(a) * rr, math.sin(a) * rr), (math.cos(a + ww) * r1, math.sin(a + ww) * r1), (math.cos(a - ww) * r1, math.sin(a - ww) * r1)]
        shape(f'{name}{i}', pts, mat, 0, root)
    return root
fl1 = focus_lines('fla', 90, 30, M['white'], 1); fl2 = focus_lines('flb', 90, 30, M['white'], 2)
show(fl1, [(0, True), (2, False), (4, True), (6, False), (8, True), (P1 + 2, False)])
show(fl2, [(0, False), (2, True), (4, False), (6, True), (8, False)])

# halftone (retícula): pontos cujo raio cresce com a distância do centro
def halftone_mat(name, color, freq=9.0, r_in=0.05, r_out=0.42, d0=0.0, d1=7.0, invert=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sc = nt.nodes.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs[3].default_value = freq; nt.links.new(tc.outputs['Object'], sc.inputs[0])
    fr = nt.nodes.new('ShaderNodeVectorMath'); fr.operation = 'FRACTION'; nt.links.new(sc.outputs[0], fr.inputs[0])
    sb = nt.nodes.new('ShaderNodeVectorMath'); sb.operation = 'SUBTRACT'; sb.inputs[1].default_value = (0.5, 0.5, 0.0); nt.links.new(fr.outputs[0], sb.inputs[0])
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(sb.outputs[0], sep.inputs[0])
    cmb = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(sep.outputs[0], cmb.inputs[0]); nt.links.new(sep.outputs[1], cmb.inputs[1])
    ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; nt.links.new(cmb.outputs[0], ln.inputs[0])
    sep2 = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep2.inputs[0])
    cm2 = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(sep2.outputs[0], cm2.inputs[0]); nt.links.new(sep2.outputs[1], cm2.inputs[1])
    dist = nt.nodes.new('ShaderNodeVectorMath'); dist.operation = 'LENGTH'; nt.links.new(cm2.outputs[0], dist.inputs[0])
    rr = nt.nodes.new('ShaderNodeMapRange'); rr.inputs['From Min'].default_value = d0; rr.inputs['From Max'].default_value = d1
    rr.inputs['To Min'].default_value = r_in; rr.inputs['To Max'].default_value = r_out; nt.links.new(dist.outputs['Value'], rr.inputs['Value'])
    lt = nt.nodes.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'; nt.links.new(ln.outputs['Value'], lt.inputs[0]); nt.links.new(rr.outputs[0], lt.inputs[1])
    a = lt.outputs[0]
    if invert:
        iv = nt.nodes.new('ShaderNodeMath'); iv.operation = 'SUBTRACT'; iv.inputs[0].default_value = 1.0; nt.links.new(a, iv.inputs[1]); a = iv.outputs[0]
    em.inputs['Color'].default_value = (*color, 1)
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(a, mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], o.inputs[0]); m.blend_method = 'BLEND'; m.shadow_method = 'NONE'
    return m

# painéis diagonais: (corte em x nas bordas superior/inferior)
def panel(name, quad, depth, enter_from, t0, content):
    root = empty(name, (0, 0), depth)
    shape(name + 'bd', quad, M['white'], 0.02, root)               # borda/gutter branca
    inner = [(x * 0.97, z * 0.97) for x, z in quad]
    cx = sum(p[0] for p in quad) / 4; cz = sum(p[1] for p in quad) / 4
    inner = [(cx + (x - cx) * 0.95, cz + (z - cz) * 0.93) for x, z in quad]
    shape(name + 'bk', inner, M['black'], 0.01, root)
    content(root, inner, cx, cz)
    sx, sz = enter_from
    for f, (x, z) in [(0, (sx, sz)), (t0, (sx, sz)), (t0 + 4, (-sx * 0.04, -sz * 0.04)), (t0 + 6, (0, 0))]:
        root.location = (x, depth, z); root.keyframe_insert('location', frame=f)
    for fc in root.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            if kp.co[0] == t0: kp.interpolation = 'QUAD'; kp.easing = 'EASE_OUT'
    return root

Q1 = [(-9, 5), (-0.2, 5), (-2.4, -5), (-9, -5)]
Q2 = [(0.2, 5), (9, 5), (9, 0.6), (-0.75, 0.6)]
Q3 = [(-0.95, -0.2), (9, -0.2), (9, -5), (-2.0, -5)]
if PORTRAIT:
    Q1 = [(-6, 7), (6, 7), (6, 3.0), (-6, 1.6)]
    Q2 = [(-6, 1.2), (6, 2.6), (6, -2.0), (-6, -1.0)]
    Q3 = [(-6, -1.4), (6, -2.4), (6, -7), (-6, -7)]

def c_eye(root, q, cx, cz):
    shape('e_bg', q, M['skin'], 0.0, root)
    e = empty('eye', (cx, cz + 0.2), -0.01, root); e.scale = (1.15, 1.15, 1.15)
    alm = [(math.cos(t) * 2.4, math.sin(t) * (1.25 if math.sin(t) > 0 else 0.95)) for t in [math.tau * i / 60 for i in range(60)]]
    shape('e_w', alm, M['white'], 0, e)
    shape('e_i', circle_pts(0.1, -0.05, 1.05, 48), M['iris'], -0.01, e)
    shape('e_i2', circle_pts(0.1, -0.35, 0.75, 48, math.pi, math.tau), M['iris2'], -0.015, e)
    shape('e_p', circle_pts(0.1, 0.0, 0.45, 32), M['black'], -0.02, e)
    shape('e_h1', circle_pts(-0.35, 0.4, 0.28, 20), M['white'], -0.03, e)
    shape('e_h2', circle_pts(0.55, -0.45, 0.12, 16), M['white'], -0.03, e)
    lash = [(-2.7, 0.1), (-1.6, 1.25), (0, 1.55), (1.6, 1.3), (2.8, 0.5), (2.5, 0.75), (1.5, 1.55), (0, 1.85), (-1.7, 1.55)]
    shape('e_l', lash, M['black'], -0.04, e)
    shape('e_brow', [(-2.4, 2.3), (0.3, 2.9), (2.6, 2.6), (0.3, 2.65)], M['black'], -0.04, e)
    stroke('e_lo', [(-2.2, -0.4), (0, -0.98), (2.2, -0.5)], M['black'], 0.035, -0.04, e)
    for f, sz in [(0, 1.0), (P1 + 6, 1.0), (P1 + 8, 0.1), (P1 + 10, 1.0), (IMPACT - 3, 1.0), (IMPACT - 1, 0.6)]:
        e.scale = (1.15, 1.15, 1.15 * sz); e.keyframe_insert('scale', frame=f)

def c_sfx(root, q, cx, cz):
    shape('s_bg', q, M['blue'], 0.0, root)
    for i in range(26):
        z = cz - 2.5 + i * 0.2 + rng.uniform(-0.05, 0.05); L = rng.uniform(2, 6); x0 = rng.uniform(-3, 5)
        shape(f's_l{i}', [(cx + x0, z), (cx + x0 + L, z + 0.03), (cx + x0 + L, z - 0.03)], M['sky'], -0.01, root)
    t = text3d(None, 'ドン', CJK, 2.2, 0, 0, 0, (1.0, 0.85, 0.1), 1.0) if False else None
    cu = bpy.data.curves.new('sfx', 'FONT'); cu.body = 'ドン！'; cu.font = bpy.data.fonts.load(CJK); cu.size = 3.6; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    cu.offset = 0.0; cu.extrude = 0
    tx = link(bpy.data.objects.new('sfx', cu)); tx.parent = root; tx.rotation_euler = (math.pi / 2, math.radians(8), 0); tx.location = (cx + 0.4, -0.03, cz - 0.1)
    cu.materials.append(M['gold'])
    cu2 = cu.copy(); cu2.offset = 0.07; tx2 = link(bpy.data.objects.new('sfx2', cu2)); tx2.parent = root
    tx2.rotation_euler = tx.rotation_euler; tx2.location = (cx + 0.4, -0.02, cz - 0.1); cu2.materials.clear(); cu2.materials.append(M['black'])
    for f, sc in [(0, 0.0), (P2 + 2, 0.0), (P2 + 5, 1.25), (P2 + 7, 1.0)]:
        for o in (tx, tx2): o.scale = (sc, sc, sc); o.keyframe_insert('scale', frame=f)

def c_fist(root, q, cx, cz):
    shape('f_bg', q, M['orange'], 0.0, root)
    ht = shape('f_ht', q, halftone_mat('fht', (0.55, 0.05, 0.0), freq=7, r_in=0.0, r_out=0.45, d0=0, d1=6), -0.005, root)
    burst_r = empty('f_b', (cx + 1.5, cz), -0.01, root)
    for i in range(16):
        a = i / 16 * math.tau
        shape(f'f_sp{i}', [(0, 0), (math.cos(a - 0.12) * 4, math.sin(a - 0.12) * 4), (math.cos(a + 0.12) * 4, math.sin(a + 0.12) * 4)], M['gold'] if i % 2 else M['white'], 0, burst_r)
    shape('f_core', circle_pts(cx + 1.5, cz, 0.9, 32), M['white'], -0.02, root)
    # punho estilizado
    fist = empty('fist', (cx + 1.3, cz), -0.03, root)
    shape('f_h', [(-1.1, -0.8), (0.9, -0.9), (1.2, 0.6), (-0.9, 0.9)], M['skin'], 0, fist)
    for k in range(4):
        shape(f'f_k{k}', circle_pts(1.05, -0.65 + k * 0.42, 0.22, 16), M['skin'], -0.005, fist)
        stroke(f'f_kl{k}', circle_pts(1.05, -0.65 + k * 0.42, 0.22, 16, -1.6, 1.6), M['black'], 0.03, -0.01, fist)
    stroke('f_o', [(-1.1, -0.8), (0.9, -0.9), (1.27, -0.6), (1.27, 0.75), (-0.9, 0.9), (-1.1, -0.8)], M['black'], 0.05, -0.01, fist)
    shape('f_arm', [(-1.1, -0.7), (-6, -1.2), (-6, 0.9), (-0.9, 0.8)], M['red'], 0.005, fist)
    for f, x in [(0, -1.5), (P3 + 3, -1.5), (P3 + 6, 0.3), (P3 + 8, 0.0)]:
        fist.location = (cx + 1.3 + x, -0.03, cz); fist.keyframe_insert('location', frame=f)
    for f, r in [(0, 0), (N - 1, 1.2)]:
        burst_r.rotation_euler = (0, r, 0); burst_r.keyframe_insert('rotation_euler', frame=f)

p1 = panel('p1', Q1, 20, (-14, 0) if not PORTRAIT else (0, 12), P1, c_eye)
p2 = panel('p2', Q2, 19, (14, 0) if not PORTRAIT else (12, 0), P2, c_sfx)
p3 = panel('p3', Q3, 18, (14, -2) if not PORTRAIT else (0, -12), P3, c_fist)
# painéis saem voando no impacto
for k, (p, d) in enumerate([(p1, (-1, 0.4)), (p2, (1, 0.6)), (p3, (1, -0.6))]):
    p.keyframe_insert('location', frame=IMPACT - 1)
    p.location = (d[0] * 18, p.location.y, d[1] * 14); p.keyframe_insert('location', frame=IMPACT + 3)
    p.rotation_euler = (0, 0, 0); p.keyframe_insert('rotation_euler', frame=IMPACT - 1)
    p.rotation_euler = (0, d[0] * 0.4, 0); p.keyframe_insert('rotation_euler', frame=IMPACT + 3)

# quadro de impacto: negativo preto/branco com silhueta
imp = empty('impact', (0, 0), 10)
shape('imp_bg', [(-30, -30), (30, -30), (30, 30), (-30, 30)], M['white'], 0, imp)
focus_lines('imp_fl', 70, 0, M['black'], 9, r0=3.0)
bpy.data.objects['imp_fl'].parent = imp; bpy.data.objects['imp_fl'].location = (0, -0.01, 0)
SIL = [[(-1.3, -7), (-1.0, -1.0), (-1.7, 0.9), (1.7, 0.9), (1.0, -1.0), (1.3, -7)],
       circle_pts(0, 1.95, 0.8, 32),
       [(-0.8, 2.4), (-1.4, 3.3), (-0.4, 2.7), (0.0, 3.7), (0.4, 2.7), (1.3, 3.4), (0.85, 2.4)],
       [(0.9, 0.7), (2.5, 3.0), (3.2, 2.6), (1.6, 0.1)], circle_pts(2.95, 3.0, 0.5, 24),
       [(-1.5, 0.8), (-2.6, -1.7), (-2.0, -1.9), (-1.0, 0.1)]]
for k, sp in enumerate(SIL): shape(f'imp_sil{k}', sp, M['black'], -0.02, imp)
show(imp, [(0, False), (IMPACT, True), (IMPACT + 1, False), (IMPACT + 2, True), (BOOM, False)])
inv = empty('impinv', (0, 0), 9.9)
shape('inv_bg', [(-30, -30), (30, -30), (30, 30), (-30, 30)], M['black'], 0, inv)
[shape(f'inv_sil{k}', sp, M['white'], -0.02, inv) for k, sp in enumerate(SIL)]
show(inv, [(0, False), (IMPACT + 1, True), (IMPACT + 2, False)])

# estouro com retícula
boom = empty('boom', (0, 0), 6)
shape('b_bg', [(-30, -30), (30, -30), (30, 30), (-30, 30)], M['red'], 0.5, boom)
shape('b_ht', [(-30, -30), (30, -30), (30, 30), (-30, 30)], halftone_mat('bht', (0.35, 0.0, 0.02), freq=4.5, r_in=0.0, r_out=0.48, d0=1, d1=9), 0.4, boom)
sun = empty('b_sun', (0, 0), 0.2, boom)
for i in range(24):
    a = i / 24 * math.tau
    shape(f'b_r{i}', [(0, 0), (math.cos(a - 0.07) * 20, math.sin(a - 0.07) * 20), (math.cos(a + 0.07) * 20, math.sin(a + 0.07) * 20)], M['orange'], 0, sun)
shape('b_disc', circle_pts(0, 0, 2.6, 64), M['white'], 0.1, boom)
stroke('b_ring', circle_pts(0, 0, 3.0, 64) + [circle_pts(0, 0, 3.0, 64)[0]], M['white'], 0.12, 0.1, boom)
for f, r in [(BOOM, 0.0), (N - 1, 0.5)]:
    sun.rotation_euler = (0, r, 0); sun.keyframe_insert('rotation_euler', frame=f)
for f, sc in [(BOOM, 0.6), (BOOM + 3, 1.08), (BOOM + 5, 1.0)]:
    boom.scale = (sc, sc, sc); boom.keyframe_insert('scale', frame=f)
show(boom, [(0, False), (BOOM, True)])
# carimbo 見参
stamp = empty('stamp', (0, 0), 1)
STAMP = emit_mat('stampred', (0.85, 0.03, 0.04), 1.0)
sq = [(-1.9, -1.9), (1.9, -1.9), (1.9, 1.9), (-1.9, 1.9)]
shape('st_sq', sq, STAMP, 0, stamp)
stroke('st_in', [(-1.6, -1.6), (1.6, -1.6), (1.6, 1.6), (-1.6, 1.6), (-1.6, -1.6)], M['paper'], 0.06, -0.01, stamp)
cu = bpy.data.curves.new('kanji', 'FONT'); cu.body = '見参'; cu.font = bpy.data.fonts.load(CJK); cu.size = 1.45; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
cu.space_character = 0.9
kj = link(bpy.data.objects.new('kanji', cu)); kj.parent = stamp; kj.rotation_euler = (math.pi / 2, 0, 0); kj.location = (0, -0.02, 0)
cu.materials.append(M['paper'])
# texto em coluna (vertical): quebra em duas linhas
cu.body = '見\n参'; cu.size = 3.5; cu.space_line = 0.6
for f, d, sc, rot in [(0, -8, 0, -0.5), (BOOM + 1, -8, 0, -0.5), (BOOM + 2, -6, 2.6, -0.35), (BOOM + 5, 0.5, 0.92, -0.12), (BOOM + 7, 0.5, 1.04, -0.14), (BOOM + 9, 0.5, 1.0, -0.13)]:
    stamp.location = (0, d, 0); stamp.scale = (sc, sc, sc); stamp.rotation_euler = (0, rot, 0)
    for pth in ('location', 'scale', 'rotation_euler'): stamp.keyframe_insert(pth, frame=f)
# respingos de tinta do carimbo
for i in range(14):
    a = rng.uniform(0, math.tau); d = rng.uniform(2.4, 3.4)
    sp = shape(f'ink{i}', circle_pts(0, 0, rng.uniform(0.05, 0.16), 12), STAMP, 0.02, stamp, loc=(math.cos(a) * d, math.sin(a) * d))
    for f, v in [(0, 0.0), (BOOM + 4, 0.0), (BOOM + 6, 1.0)]:
        sp.scale = (v, v, v); sp.keyframe_insert('scale', frame=f)

paper('grain', (1, 1, 1), -5, amount=0.05, scale=140)
cd = cam.data; k0 = cd.ortho_scale
for f, k in [(0, k0 * 1.08), (P1, k0), (IMPACT - 1, k0 * 0.97), (IMPACT, k0 * 0.9), (BOOM, k0 * 1.05), (N - 1, k0 * 0.95)]:
    cd.ortho_scale = k; cd.keyframe_insert('ortho_scale', frame=f)
rs = random.Random(4)
for f in range(N):
    amp = 0.0
    if IMPACT <= f < IMPACT + 4: amp = 0.35
    if BOOM + 4 <= f < BOOM + 12: amp = 0.3 * (1 - (f - BOOM - 4) / 8)
    cam.location = (rs.uniform(-1, 1) * amp, -20, rs.uniform(-1, 1) * amp); cam.keyframe_insert('location', frame=f)
still_or_anim(s, OUT)
