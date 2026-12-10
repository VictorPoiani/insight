"""
Eclipse Carmesim & Fenda Dimensional (Infernal / cósmico, lendária) — 4,0 s (120 quadros).
Uma fenda vertical de luz rasga o vazio e se abre revelando um eclipse vermelho e violeta;
a coroa ferve, brasas sobem, e a fenda se fecha num único ponto de luz.

 1–25  Abertura: a fenda escala em X de 0,01 a 1 e revela o eclipse atrás dela.
25–65  Clímax: a coroa (círculo com deslocamento de alta frequência) pulsa e as brasas sobem.
65–120 Colapso: a fenda se fecha e some num ponto de luz em 105; brasas seguem até 120.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 120
s = reset(OUT, W, H, FPS, N, bloom=(0.75, 0.12, 6.5))
rng = random.Random(1054)
cam = camera((0, -12, 0), (0, 0, 0), lens=48 if PORTRAIT else 46, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0))
U = 1.55
R = 0.92 * U                       # núcleo negro

RED, VIOLET, WHITE = (0.863, 0.058, 0.058), (0.202, 0.042, 0.847), (1.0, 1.0, 1.0)   # #EF4444, #7C3AED, #FFFFFF (linear)

backdrop(scr, 10, [(0, (0.004, 0.0, 0.002)), (1, (0.0, 0.0, 0.0))], size=15)

# ------------------------------------------------------------------ eclipse
core = disc('core', 0.0, R, 160); core.location = scr(0, 0, 0); scr.face(core)
core.data.materials.append(emit_mat('core', (0.0, 0.0, 0.0), 1.0))

# coroa em chamas (ruído polar escoando para fora)
cor_m, cor_gain = polar_fire('corona', R * 1.0, R * 1.75,
                             [(0.0, (*VIOLET, 0.0)), (0.12, (*VIOLET, 1.0)), (0.32, (*RED, 1.0)), (0.7, (1.0, 0.42, 0.3, 1.0)), (1.0, (*WHITE, 1.0))],
                             [(0, 0.0), (N - 1, 3.0)], [(0, 0.0), (N - 1, 1.6)], k_ang=7.0, k_rad=3.4, strength_=1.5, edge=0.42, scale=1.6)
cor = disc('cor', R * 0.96, R * 1.9, 160); cor.location = scr(0, 0, 0.05); scr.face(cor); cor.data.materials.append(cor_m)
keys(cor_gain.inputs[1], [(0, 0.55), (25, 0.85), (40, 1.05), (52, 0.88), (65, 0.98), (N - 1, 0.85)])

# anel de alta frequência: círculo com Displace (ruído fino) animado
bpy.ops.mesh.primitive_circle_add(vertices=720, radius=R * 1.01, fill_type='NOTHING')
ring = bpy.context.active_object; ring.name = 'ring_hf'
bpy.ops.object.convert(target='CURVE'); ring.data.bevel_depth = 0.012; ring.data.bevel_resolution = 2
bpy.ops.object.convert(target='MESH')
ring.location = scr(0, 0, -0.02); scr.face(ring)
tx = bpy.data.textures.new('hf', 'STUCCI'); tx.noise_scale = 0.06; tx.turbulence = 6
drv = bpy.data.objects.new('hf_drv', None); link(drv); anim_loc(drv, [(0, (0, 0, 0)), (N - 1, (0.6, 0.4, 2.0))])
md = ring.modifiers.new('disp', 'DISPLACE'); md.texture = tx; md.texture_coords = 'OBJECT'; md.texture_coords_object = drv
md.direction = 'NORMAL'; md.strength = 0.09; md.mid_level = 0.5
ring_m = add_mat('ringhf', (1.0, 0.75, 0.7), 0.0); ring.data.materials.append(ring_m)
keys(strength(ring_m), [(0, 2.0), (25, 4.0), (40, 6.0), (65, 4.0), (N - 1, 3.0)])
inner = disc('inner_rim', R * 0.985, R * 1.005, 160); inner.location = scr(0, 0, -0.03); scr.face(inner)
in_m = add_mat('inner', WHITE, 0.0); inner.data.materials.append(in_m)
keys(strength(in_m), [(0, 1.5), (25, 3.0), (40, 4.5), (65, 3.0), (N - 1, 2.5)])

glow(scr, 'halo_r', RED, 7.5, 0.4, [(0, 0.03), (25, 0.1), (40, 0.16), (65, 0.12), (N - 1, 0.09)], 2.6)
glow(scr, 'halo_v', VIOLET, 11.0, 0.6, [(0, 0.02), (25, 0.06), (65, 0.07), (N - 1, 0.05)], 2.4)

# ------------------------------------------------------------------ fenda (cortinas de vazio)
VOID = emit_mat('void', (0.0, 0.0, 0.0), 1.0)
HALF = 7.5                     # meia largura máxima da fenda (cobre a tela inteira)
def rift_w(f):
    """meia largura da fenda: 0,01 → 1 (1–25), respira, fecha em 65–105"""
    if f <= 25: return 0.01 + (1 - 0.01) * ease(f / 25, 'in')
    if f <= 65: return 1.0
    if f <= 105: return max(0.0, 1 - ease((f - 65) / 40, 'in'))
    return 0.0

rift = plane('rift'); rift.location = scr(0, 0, -1.0); scr.face(rift)       # o "rasgo" em si, só como referência de escala
rift.hide_render = True
left = plane('curtainL'); right = plane('curtainR')
for c in (left, right):
    c.scale = (HALF, 8, 1); scr.face(c); c.data.materials.append(VOID)
# bordas incandescentes da fenda
edge_ms = []
edges = []
for side in (-1, 1):
    m = add_mat(f'edge{side}', (1.0, 0.55, 0.5), 0.0); edge_ms.append(m)
    e = plane(f'edge{side}'); e.scale = (0.02, 8, 1); scr.face(e); e.data.materials.append(m); edges.append(e)
    g = glow(scr, f'edgeg{side}', RED, 1.0, -1.06, [(0, 0.0)], 2.0); g.scale = (0.18, 7.0, 1); edges.append(g)

for f in range(0, N + 1):
    w = rift_w(f) * HALF
    open_ = w > 0.002
    rift.scale = (max(w, 0.001), 8, 1); rift.keyframe_insert('scale', frame=f)
    left.location = scr(-w - HALF, 0, -1.0); right.location = scr(w + HALF, 0, -1.0)
    left.keyframe_insert('location', frame=f); right.keyframe_insert('location', frame=f)
    for j, side in enumerate((-1, 1)):
        e, g = edges[j * 2], edges[j * 2 + 1]
        e.location = scr(side * w, 0, -1.04); g.location = scr(side * w, 0, -1.06)
        e.keyframe_insert('location', frame=f); g.keyframe_insert('location', frame=f)
# intensidade das bordas: forte no rasgo e no fechamento
for m in edge_ms:
    keys(strength(m), [(0, 10.0), (10, 7.0), (25, 3.0), (65, 3.0), (95, 6.0), (104, 10.0), (106, 0.0)])
for j in (1, 3):
    em_g = edges[j].data.materials[0].node_tree.nodes
    mu = [n for n in em_g if n.type == 'MATH' and n.operation == 'MULTIPLY'][0]
    for f, v in [(0, 0.6), (12, 0.45), (25, 0.12), (65, 0.12), (95, 0.4), (104, 0.8), (106, 0.0)]:
        mu.inputs[1].default_value = v; mu.inputs[1].keyframe_insert('default_value', frame=f)

# ponto de luz no fechamento (105)
glow(scr, 'pin', WHITE, 1.2, -1.3, [(0, 0.0), (100, 0.0), (105, 3.0), (110, 1.2), (N - 1, 0.0)], 2.6)
glow(scr, 'pin_r', RED, 4.5, -1.25, [(0, 0.0), (100, 0.0), (105, 0.35), (114, 0.08), (N - 1, 0.0)], 2.4)
glow(scr, 'open_flash', (1.0, 0.85, 0.85), 3.0, -1.2, [(0, 0.0), (2, 0.4), (12, 0.08), (25, 0.0)], 2.6)
shockwave(scr, RED, 105, 120, s0=0.1, s1=4.5, strength_=5.0, minor=0.012, depth=-1.3)

# ------------------------------------------------------------------ brasas (na frente da fenda: sobrevivem ao fechamento)
ember_m = [emit_mat(f'emb{i}', c, 11.0) for i, c in enumerate([RED, (1.0, 0.5, 0.3), VIOLET, WHITE])]
for i in range(70):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.01, 0.026))
    ob = bpy.context.active_object; ob.data.materials.append(ember_m[i % 4])
    a = rng.uniform(0, math.tau); r0 = rng.uniform(R * 0.95, R * 1.6)
    t0 = rng.uniform(25, 80); life = rng.uniform(30, 55); sw = rng.uniform(-0.35, 0.35); dp = rng.uniform(-1.8, -1.35)
    for f in range(0, N + 1, 2):
        t = (f - t0) / life
        k = max(0.0, min(1.0, t))
        x0, y0 = math.cos(a) * r0, math.sin(a) * r0
        ob.location = scr(x0 + sw * math.sin(k * 5 + i), y0 + 2.8 * k, dp)
        sc = 0.0 if t < 0 or t > 1 else min(1, t * 8) * (1 - t) ** 0.4
        ob.scale = (sc,) * 3; ob.keyframe_insert('location', frame=f); ob.keyframe_insert('scale', frame=f)

camera_move(cam, [(0, -0.3), (25, 0.2), (65, 0.5), (N - 1, 0.6)], shake=(2, 14, 0.06))
still_or_anim(s, OUT)
