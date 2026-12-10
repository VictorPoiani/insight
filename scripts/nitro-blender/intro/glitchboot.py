"""
Boot Glitch (Cyber, épica) — 1,9 s.
O CRT liga (linha que abre), o boot roda linha a linha com barra de progresso,
o sinal falha em fatias e aberração RGB e (≈70 %) estabiliza: SINAL OK com
pulso de luz, scanlines e curvatura de tubo.
"""
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import *

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 57; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.7, 0.08, 5.5))
rng = random.Random(9)
cam = ortho_cam(PORTRAIT, land_w=16, port_h=14)
ON, BOOT0, BAR0, BAR1, GL0, BOOM = 0, F(0.1), F(0.36), F(0.58), F(0.6), F(0.7)
MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'
font = bpy.data.fonts.load(MONO)
XL = -7.0 if not PORTRAIT else -4.0
SZ = 0.5 if not PORTRAIT else 0.34

def show(ob, pairs):
    for f, v in pairs:
        for o in [ob] + list(ob.children_recursive):
            o.hide_render = not v; o.keyframe_insert('hide_render', frame=f)

shape('bg', [(-30, -30), (30, -30), (30, 30), (-30, 30)], emit_mat('bg', (0.0, 0.0, 0.0)), 40)
scr_bg = shape('screen', [(-30, -30), (30, -30), (30, 30), (-30, 30)], emit_mat('scrbg', (0.004, 0.02, 0.025)), 30)
# CRT ligando: linha branca abre na horizontal e depois na vertical
crt = shape('crt', [(-1, -1), (1, -1), (1, 1), (-1, 1)], emit_mat('crtw', (0.85, 1.0, 1.0), 4.0), 5)
for f, sx, sz in [(0, 0.0, 0.01), (2, 9.0, 0.015), (4, 9.0, 0.015), (6, 9.0, 6.0), (8, 9.0, 6.0)]:
    crt.scale = (sx, 1, sz); crt.keyframe_insert('scale', frame=f)
show(crt, [(0, True), (8, False)])
show(scr_bg, [(0, False), (7, True)])
dot = glow(None, 'crtdot', (0.7, 1.0, 1.0), 0.6, 0, [(0, 4.0), (2, 2.0), (6, 0.0)], 2.0) if False else None

RGB = [((1.0, 0.05, 0.15), 'r'), ((0.05, 1.0, 0.45), 'g'), ((0.1, 0.35, 1.0), 'b')]
CH = {c: add_mat(f'ch{c}', col, 1.0) for col, c in RGB}
keys(strength(CH['r']), [(0, 1.0), (BOOM, 1.0), (BOOM + 3, 1.6), (N - 1, 1.2)])
keys(strength(CH['g']), [(0, 1.0), (BOOM, 1.0), (BOOM + 3, 1.6), (N - 1, 1.2)])
keys(strength(CH['b']), [(0, 1.0), (BOOM, 1.0), (BOOM + 3, 1.6), (N - 1, 1.2)])
jitter_objs = []
def rgb_text(name, body, x, z, size, depth=10, align='LEFT', amp=0.05):
    root = empty(name, (x, z), depth)
    for col, c in RGB:
        cu = bpy.data.curves.new(name + c, 'FONT'); cu.body = body; cu.font = font; cu.size = size; cu.align_x = align
        ob = link(bpy.data.objects.new(name + c, cu)); ob.parent = root; ob.rotation_euler = (math.pi / 2, 0, 0)
        ob.location = (0, -0.001 * 'rgb'.index(c), 0); cu.materials.append(CH[c])
        jitter_objs.append((ob, c, amp))
    return root

LINES = ['INSIGHT BIOS v2.6  (c) NITRO SYSTEMS', 'CPU ..... 8 NUCLEOS @ 4.2 GHz   [OK]', 'MEMORIA . 65536 MB            [OK]',
         'MONTANDO /perfil ............. [OK]', 'CARREGANDO TEMA NITRO ........ [OK]', 'SINCRONIZANDO AURA ........... [  ]',
         'VERIFICANDO ASSINATURA ...... [OK]']
if PORTRAIT: LINES = [l[:24] for l in LINES]
lines = []
for i, body in enumerate(LINES):
    z = 3.9 - i * 0.72 if not PORTRAIT else 5.6 - i * 0.6
    t = BOOT0 + i * 3
    ln = rgb_text(f'ln{i}', body, XL, z, SZ)
    for f, sx in [(0, 0.0), (t, 0.0), (t + 2, 1.0)]:
        ln.scale = (sx, 1, 1); ln.keyframe_insert('scale', frame=f)
    lines.append(ln)
# cursor piscando
cur = shape('cursor', [(0, 0), (0.22, 0), (0.22, 0.34), (0, 0.34)], add_mat('cur', (0.3, 1.0, 0.7), 2.0), 9.9)
for f in range(0, BOOM):
    i = min(len(LINES) - 1, max(0, (f - BOOT0) // 3))
    z = (3.9 - (i + 1) * 0.72) if not PORTRAIT else (5.6 - (i + 1) * 0.6)
    cur.location = (XL, 9.9, z); cur.keyframe_insert('location', frame=f)
    cur.hide_render = (f // 3) % 2 == 1 or f < 8; cur.keyframe_insert('hide_render', frame=f)
cur.hide_render = True; cur.keyframe_insert('hide_render', frame=BOOM)
# barra de progresso
bz = -1.9 if not PORTRAIT else 0.6
bw = 6.0 if not PORTRAIT else 3.6
frame_ = stroke('barf', [(-bw, bz - 0.25), (bw, bz - 0.25), (bw, bz + 0.25), (-bw, bz + 0.25), (-bw, bz - 0.25)], add_mat('barfm', (0.3, 1.0, 0.8), 1.5), 0.025, 9.8)
fill_root = empty('fillr', (-bw + 0.08, bz), 9.7)
shape('fill', [(0, -0.17), (2 * bw - 0.16, -0.17), (2 * bw - 0.16, 0.17), (0, 0.17)], add_mat('fillm', (0.2, 1.0, 0.75), 2.2), 0, fill_root)
for f, v in [(0, 0.0), (BAR0, 0.0), (BAR0 + 3, 0.18), (BAR0 + 6, 0.22), (BAR1 - 3, 0.88), (BAR1, 1.0)]:
    fill_root.scale = (max(v, 0.0001), 1, 1); fill_root.keyframe_insert('scale', frame=f)
show(frame_, [(0, False), (BAR0, True), (BOOM, False)]); show(fill_root, [(0, False), (BAR0, True), (BOOM, False)])
pct = rgb_text('pct', 'CARREGANDO PERFIL', 0, bz - 0.85, SZ, align='CENTER')
show(pct, [(0, False), (BAR0, True), (BOOM, False)])
for ln in lines: show(ln, [(0, True), (BOOM, False)])

# fatias de falha
SL = [add_mat(f'sl{i}', c, 1.2) for i, c in enumerate([(1, 0.1, 0.5), (0.1, 1, 0.9), (1, 1, 1), (0.3, 0.2, 1)])]
BLK = emit_mat('blk', (0, 0, 0))
for i in range(36):
    z = rng.uniform(-7, 7); h = rng.uniform(0.04, 0.5); x0 = rng.uniform(-10, 4); w = rng.uniform(2, 12)
    ob = shape(f'gs{i}', [(x0, z), (x0 + w, z), (x0 + w, z + h), (x0, z + h)], SL[i % 4] if i % 3 else BLK, 8 - i * 0.01)
    pairs = [(0, False)]
    for k in range(rng.randint(1, 3)):
        t = rng.randint(BOOT0, GL0 - 2); pairs += [(t, True), (t + 1, False)]
    for k in range(3):
        t = rng.randint(GL0, BOOM - 1); pairs += [(t, True), (t + 1, False)]
    pairs.sort(key=lambda p: p[0]); show(ob, pairs)
# negativo rápido no auge
neg = shape('neg', [(-30, -30), (30, -30), (30, 30), (-30, 30)], emit_mat('negw', (0.8, 1.0, 1.0), 1.0), 7)
show(neg, [(0, False), (BOOM - 3, True), (BOOM - 2, False), (BOOM - 1, True), (BOOM, False)])

# aberração RGB: deslocamentos por quadro, fortes na falha, zeram no estouro
for f in range(N):
    if f < BOOT0: a = 0.0
    elif f < GL0: a = 0.04 + (0.25 if rng.random() < 0.15 else 0.0)
    elif f < BOOM: a = 0.35 + rng.uniform(0, 0.25)
    else: a = 0.12 * max(0, 1 - (f - BOOM) / 6)
    for ob, c, amp in jitter_objs:
        dx = {'r': -1, 'g': 0, 'b': 1}[c] * a + (rng.uniform(-a, a) * 0.5 if a > 0.2 else 0)
        dz = rng.uniform(-a, a) * 0.2
        ob.location = (dx, ob.location.y, dz); ob.keyframe_insert('location', frame=f)
    for fc in []: pass
for ob, c, amp in jitter_objs:
    for fc in ob.animation_data.action.fcurves:
        for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT'

# estabiliza: SINAL OK
okr = rgb_text('ok', 'SINAL OK', 0, -0.45, 1.5 if not PORTRAIT else 1.1, depth=6, align='CENTER')
show(okr, [(0, False), (BOOM, True)])
for f, sc in [(BOOM, 1.4), (BOOM + 3, 0.95), (BOOM + 5, 1.0), (N - 1, 1.05)]:
    okr.scale = (sc, sc, sc); okr.keyframe_insert('scale', frame=f)
sub = rgb_text('sub', '> PERFIL NITRO CARREGADO_', 0, -1.6 if not PORTRAIT else -1.4, SZ * 1.1, depth=6, align='CENTER')
show(sub, [(0, False), (BOOM + 3, True)])
ring = stroke('ring', circle_pts(0, 0, 1.0, 64) + [circle_pts(0, 0, 1.0, 64)[0]], add_mat('ringm', (0.3, 1.0, 0.85), 3.0), 0.03, 6.5)
for f, sc in [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 1.0), (BOOM + 12, 12.0)]:
    ring.scale = (sc, 1, sc); ring.keyframe_insert('scale', frame=f)
keys(strength(bpy.data.materials['ringm']), [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 4.0), (BOOM + 12, 0.0)])
pul = shape('pulse', circle_pts(0, 0, 6, 64), add_mat('pulsem', (0.2, 0.9, 0.8), 0.0), 7.5)
keys(strength(bpy.data.materials['pulsem']), [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 0.12), (BOOM + 8, 0.0), (N - 1, 0.0)])
# grade de fundo após estabilizar
GR = add_mat('grid', (0.1, 0.6, 0.6), 0.0)
keys(strength(GR), [(0, 0.0), (BOOM, 0.0), (BOOM + 4, 0.35), (N - 1, 0.25)])
for i in range(-16, 17):
    stroke(f'gx{i}', [(i, -10), (i, 10)], GR, 0.01, 12); stroke(f'gz{i}', [(-17, i * 0.8), (17, i * 0.8)], GR, 0.01, 12)

# scanlines e vinheta de tubo
def scan_mat():
    m = bpy.data.materials.new('scan'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sx.inputs[0])
    mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 22.0; nt.links.new(sx.outputs['Y'], mu.inputs[0])
    sn = nt.nodes.new('ShaderNodeMath'); sn.operation = 'SINE'; nt.links.new(mu.outputs[0], sn.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1; mr.inputs['To Max'].default_value = 0.25; nt.links.new(sn.outputs[0], mr.inputs['Value'])
    # vinheta: escurece longe do centro
    ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'
    cm = nt.nodes.new('ShaderNodeCombineXYZ'); mx_ = nt.nodes.new('ShaderNodeMath'); mx_.operation = 'MULTIPLY'; mx_.inputs[1].default_value = 0.62
    nt.links.new(sx.outputs['X'], mx_.inputs[0]); nt.links.new(mx_.outputs[0], cm.inputs[0]); nt.links.new(sx.outputs['Y'], cm.inputs[1]); nt.links.new(cm.outputs[0], ln.inputs[0])
    vg = nt.nodes.new('ShaderNodeMapRange'); vg.inputs['From Min'].default_value = 3.0; vg.inputs['From Max'].default_value = 6.5; nt.links.new(ln.outputs['Value'], vg.inputs['Value'])
    ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'ADD'; ad.use_clamp = True; nt.links.new(mr.outputs[0], ad.inputs[0]); nt.links.new(vg.outputs[0], ad.inputs[1])
    em.inputs['Color'].default_value = (0, 0, 0, 1)
    mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(ad.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], o.inputs[0]); m.blend_method = 'BLEND'; m.shadow_method = 'NONE'
    return m
shape('scan', [(-30, -30), (30, -30), (30, 30), (-30, 30)], scan_mat(), -2)
# rolagem vertical (V-hold) durante a falha
for f in range(N):
    off = 0.0
    if GL0 <= f < BOOM: off = rng.uniform(-0.8, 0.8)
    elif BOOT0 <= f < GL0 and rng.random() < 0.08: off = rng.uniform(-0.3, 0.3)
    cam.location = (0, -20, off); cam.keyframe_insert('location', frame=f)
for fc in cam.animation_data.action.fcurves:
    for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT'
cd = cam.data; k0 = cd.ortho_scale
for f, k in [(0, k0), (BOOM, k0), (BOOM + 3, k0 * 0.94), (N - 1, k0 * 0.9)]:
    cd.ortho_scale = k; cd.keyframe_insert('ortho_scale', frame=f)
still_or_anim(s, OUT)
