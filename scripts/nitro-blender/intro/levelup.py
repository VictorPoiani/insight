"""
Level Up (Games, lendária) — 2,4 s.
Arena escura com piso em grade: orbes de XP voam de todos os lados para o
herói em pixel art, a barra de XP enche em degraus e (≈70 %) estoura: pilar
de luz, anéis no chão, pixels voando, "LEVEL UP!" e os atributos subindo.
"""
import bpy, math, random, sys, os
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from flat import shape, stroke, circle_pts, empty

OUT, W, H, FPS = args(); PORTRAIT = H > W
N = 72; F = lambda p: round(p * (N - 1))
s = reset(OUT, W, H, FPS, N, bloom=(0.8, 0.06, 6.5))
rng = random.Random(42)
cam = camera((0, -12, 1.4), (0, 0, 0.2), lens=52 if PORTRAIT else 40, portrait=PORTRAIT)
scr = Screen(cam, (0, 0, 0.2))
ORB0, ORB1, BOOM = F(0.08), F(0.64), F(0.7)
GOLD, GREEN, CYAN = (1.0, 0.78, 0.15), (0.3, 1.0, 0.4), (0.3, 0.85, 1.0)

sky, sky_em = backdrop(scr, 16, [(0, (0.1, 0.04, 0.2)), (0.5, (0.03, 0.015, 0.08)), (1, (0.006, 0.004, 0.02))], size=50, center=(0, 0))
keys(sky_em.inputs['Strength'], [(0, 0.9), (BOOM, 1.6), (BOOM + 8, 1.15), (N - 1, 1.1)])
# piso em grade (3D, some no horizonte)
GRID = add_mat('grid', (0.55, 0.3, 1.0), 0.0)
keys(strength(GRID), [(0, 0.35), (BOOM - 1, 0.45), (BOOM, 1.6), (BOOM + 8, 0.6), (N - 1, 0.5)])
FLOOR = -1.6
for i in range(-14, 15):
    stroke(f'gx{i}', [(i * 1.0, 0)], GRID, 0.01) if False else None
    cu = bpy.data.curves.new(f'gx{i}', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.012
    sp = cu.splines.new('POLY'); sp.points.add(1); sp.points[0].co = (i * 1.0, -6, FLOOR, 1); sp.points[1].co = (i * 1.0, 22, FLOOR, 1)
    ob = link(bpy.data.objects.new(f'gx{i}', cu)); cu.materials.append(GRID)
for j in range(0, 28):
    y = -6 + j * 1.0
    cu = bpy.data.curves.new(f'gy{j}', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.012
    sp = cu.splines.new('POLY'); sp.points.add(1); sp.points[0].co = (-14, y, FLOOR, 1); sp.points[1].co = (14, y, FLOOR, 1)
    ob = link(bpy.data.objects.new(f'gy{j}', cu)); cu.materials.append(GRID)
glow(scr, 'horizon', (0.6, 0.25, 1.0), 16, 15, [(0, 0.25), (BOOM, 0.6), (N - 1, 0.35)], 2.0, y=-1.0)

# ---------- fonte de pixel 5x7 ----------
FONT = {
 'L': ["10000"] * 6 + ["11111"], 'E': ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
 'V': ["10001", "10001", "10001", "10001", "10001", "01010", "00100"], 'U': ["10001"] * 6 + ["01110"],
 'P': ["11110", "10001", "10001", "11110", "10000", "10000", "10000"], '!': ["00100"] * 5 + ["00000", "00100"],
 'A': ["01110", "10001", "10001", "11111", "10001", "10001", "10001"], 'T': ["11111"] + ["00100"] * 6,
 'K': ["10001", "10010", "10100", "11000", "10100", "10010", "10001"], 'D': ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
 'F': ["11111", "10000", "10000", "11110", "10000", "10000", "10000"], 'H': ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
 'X': ["10001", "10001", "01010", "00100", "01010", "10001", "10001"], '+': ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
 'M': ["10001", "11011", "10101", "10101", "10001", "10001", "10001"], 'G': ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
 'S': ["01111", "10000", "10000", "01110", "00001", "00001", "11110"], 'I': ["11111"] + ["00100"] * 5 + ["11111"],
 '0': ["01110", "10001", "10011", "10101", "11001", "10001", "01110"], '1': ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
 '2': ["01110", "10001", "00001", "00010", "00100", "01000", "11111"], '3': ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
 '4': ["00010", "00110", "01010", "10010", "11111", "00010", "00010"], '5': ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
 '7': ["11111", "00001", "00010", "00100", "01000", "01000", "01000"], '9': ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
 ' ': ["00000"] * 7,
}
def pixtext(name, txt, px, mat, depth, parent=None, shadow=None):
    """texto em blocos: cada pixel vira um quadradinho; devolve (raiz, largura)"""
    root = empty(name, (0, 0), depth, parent)
    wtot = (len(txt) * 6 - 1) * px
    V, Fc, Vs, Fs = [], [], [], []
    for ci, ch in enumerate(txt):
        rows = FONT[ch]
        for r, row in enumerate(rows):
            for c, b in enumerate(row):
                if b == '1':
                    x = -wtot / 2 + (ci * 6 + c) * px; z = (3 - r) * px
                    k = len(V); V += [(x, 0, z), (x + px * 0.92, 0, z), (x + px * 0.92, 0, z + px * 0.92), (x, 0, z + px * 0.92)]; Fc.append((k, k + 1, k + 2, k + 3))
                    if shadow:
                        k = len(Vs); o = px * 0.5
                        Vs += [(x + o, 0.01, z - o), (x + px + o, 0.01, z - o), (x + px + o, 0.01, z + px - o), (x + o, 0.01, z + px - o)]; Fs.append((k, k + 1, k + 2, k + 3))
    ob = mesh_obj(name + 'm', V, Fc); ob.parent = root; ob.data.materials.append(mat)
    if shadow:
        sh = mesh_obj(name + 's', Vs, Fs); sh.parent = root; sh.data.materials.append(shadow)
    return root, wtot

# ---------- herói em pixel art ----------
SPR = [
 "....KKKK....",
 "...KSSSSK...",
 "..KSSWWSSK..",
 "..KSKEEKSK..",
 "..KSSSSSSK..",
 "...KKRRKK...",
 ".KKRRRRRRKK.",
 "KSKRRGGRRKSK",
 "KSKRRGGRRKBK",
 ".K.RRRRRR.BK",
 "...KBB.BBK.B",
 "...KB...BK..",
 "..KKK...KKK.",
]
PAL = {'K': (0.02, 0.02, 0.05), 'S': (0.55, 0.6, 0.75), 'W': (0.9, 0.95, 1.0), 'E': (0.2, 1.0, 0.9), 'R': (0.65, 0.08, 0.15), 'G': (1.0, 0.78, 0.15), 'B': (0.35, 0.4, 0.55)}
HERO = empty('hero', (0, FLOOR + 0.02), 0.5)
HS = 0.16 if not PORTRAIT else 0.14
PM = {k: emit_mat('pix' + k, c, 1.0) for k, c in PAL.items()}
HL = add_mat('herolight', (1.0, 0.95, 0.7), 0.0)
keys(strength(HL), [(0, 0.0), (BOOM - 6, 0.0), (BOOM - 1, 0.3), (BOOM, 0.9), (BOOM + 6, 0.15), (N - 1, 0.08)])
byk = {}
for r, row in enumerate(SPR):
    for c, ch in enumerate(row):
        if ch == '.': continue
        x = (c - len(row) / 2) * HS; z = (len(SPR) - 1 - r) * HS
        byk.setdefault(ch, []).append((x, z))
for ch, cells in byk.items():
    V, Fc = [], []
    for x, z in cells:
        k = len(V); V += [(x, 0, z), (x + HS, 0, z), (x + HS, 0, z + HS), (x, 0, z + HS)]; Fc.append((k, k + 1, k + 2, k + 3))
    ob = mesh_obj('spr' + ch, V, Fc); ob.parent = HERO; ob.data.materials.append(PM[ch])
    ov = mesh_obj('sprl' + ch, V, Fc); ov.parent = HERO; ov.location.y = -0.005; ov.data.materials.append(HL)
# espada erguida no estouro
SW = empty('sword', (5.5 * HS, 7.5 * HS), -0.01, HERO)
sV = [(0, 0, 0), (HS, 0, 0), (HS, 0, 7 * HS), (HS * 0.5, 0, 8 * HS), (0, 0, 7 * HS)]
blade = mesh_obj('blade', sV, [(0, 1, 2, 3, 4)]); blade.parent = SW; blade.data.materials.append(emit_mat('bladem', (0.8, 0.9, 1.0), 1.4))
guard = mesh_obj('guard', [(-HS, 0, -HS * 0.2), (2 * HS, 0, -HS * 0.2), (2 * HS, 0, HS * 0.6), (-HS, 0, HS * 0.6)], [(0, 1, 2, 3)]); guard.parent = SW; guard.data.materials.append(PM['G'])
for f, r in [(0, 1.9), (BOOM - 4, 1.9), (BOOM - 1, 0.25), (BOOM, 0.0), (N - 1, 0.0)]:
    SW.rotation_euler = (0, r, 0); SW.keyframe_insert('rotation_euler', frame=f)
for f, z in [(0, 0.0), (BOOM - 3, -0.04), (BOOM, 0.25), (BOOM + 4, 0.12), (BOOM + 10, 0.18), (N - 1, 0.18)]:
    HERO.location.z = FLOOR + 0.02 + z; HERO.keyframe_insert('location', index=2, frame=f)
for f in range(0, BOOM, 4):
    HERO.location.z = FLOOR + 0.02 + 0.03 * (f // 4 % 2); HERO.keyframe_insert('location', index=2, frame=f)
glow(scr, 'aura', (1.0, 0.85, 0.3), 3.5, 0.6, [(0, 0.08), (ORB0, 0.12), (BOOM - 2, 0.35), (BOOM, 0.6), (BOOM + 8, 0.35), (N - 1, 0.3)], 2.0, y=FLOOR + 1.1)

# ---------- barra de XP ----------
BZ = 2.55 if not PORTRAIT else 3.0
BW = 3.2 if not PORTRAIT else 1.9
BAR = empty('bar', (0, BZ), -1.0)
FR = emit_mat('frame', (0.85, 0.85, 0.95), 1.4); BG = emit_mat('barbg', (0.03, 0.02, 0.06), 1.0)
shape('barbg', [(-BW, -0.14), (BW, -0.14), (BW, 0.14), (-BW, 0.14)], BG, 0.01, BAR)
stroke('barfr', [(-BW - 0.04, -0.18), (BW + 0.04, -0.18), (BW + 0.04, 0.18), (-BW - 0.04, 0.18)], FR, 0.018, 0, BAR, cyclic=True)
FILL = add_mat('fill', (0.08, 0.75, 0.2), 1.0)
keys(strength(FILL), [(0, 1.0), (BOOM - 1, 1.3), (BOOM, 4.0), (BOOM + 4, 0.0)])
fillroot = empty('fillroot', (-BW, 0), 0.0, BAR)
shape('fill', [(0, -0.12), (2 * BW, -0.12), (2 * BW, 0.12), (0, 0.12)], FILL, 0, fillroot)
xpf = 0.12; orbs_t = sorted(rng.randint(ORB0 + 6, ORB1) for _ in range(26))
lvl, _ = pixtext('lv', 'LV 41', 0.045, emit_mat('lvm', (1, 1, 1), 1.4), -0.01, BAR)
lvl.location = (-BW + 0.35, 0, 0.36)
lv2, _ = pixtext('lv2', 'LV 42', 0.045, add_mat('lv2m', GOLD, 0.0), -0.01, BAR); lv2.location = (-BW + 0.35, 0, 0.36)
keys(strength(bpy.data.materials['lv2m']), [(0, 0.0), (BOOM, 0.0), (BOOM + 1, 3.0), (N - 1, 2.0)])
key(lvl, 'scale', 0, (1, 1, 1), 'CONSTANT'); key(lvl, 'scale', BOOM + 1, (0, 0, 0), 'CONSTANT')
xp, _ = pixtext('xp', 'XP', 0.04, emit_mat('xpm', GREEN, 1.4), -0.01, BAR); xp.location = (BW - 0.3, 0, 0.36)
def fill_at(f):
    n = sum(1 for t in orbs_t if t + 1 <= f)
    return xpf + (0.97 - xpf) * n / len(orbs_t) if f < BOOM else (1.0 if f < BOOM + 3 else 0.06 + 0.02 * (f - BOOM - 3) / 10)
for f in range(0, N):
    fillroot.scale = (max(0.001, fill_at(f)), 1, 1); fillroot.keyframe_insert('scale', frame=f)
# orbes de XP: voam em curva até a barra
OM = add_mat('orb', GREEN, 5.0)
for i, t1 in enumerate(orbs_t):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.09); o = bpy.context.active_object; o.data.materials.append(OM)
    a = rng.uniform(0, math.tau); start = (math.cos(a) * 7.5, math.sin(a) * 4.5 - 0.5, rng.uniform(-1, 3)); dur = rng.randint(9, 15); t0 = t1 - dur
    ctrl = (start[0] * 0.2 + rng.uniform(-2, 2), rng.uniform(-1.0, 1.5), 0.5)
    tgt = (-BW + 2 * BW * fill_at(t1 + 1), BZ, -1.0)
    for f in range(max(0, t0 - 1), min(N, t1 + 2)):
        u = max(0.0, min(1.0, (f - t0) / dur)); u2 = u * u
        p = [(1 - u) ** 2 * start[j] + 2 * u * (1 - u) * ctrl[j] + u * u * tgt[j] for j in range(3)]
        o.location = scr(*p); sc = 0.0 if f < t0 or f > t1 else (0.6 + 0.6 * math.sin(u * math.pi))
        o.scale = (sc,) * 3; o.keyframe_insert('location', frame=f); o.keyframe_insert('scale', frame=f)
    o.scale = (0, 0, 0); o.keyframe_insert('scale', frame=0)
# brilho da barra quando um orbe chega
glow(scr, 'barglow', GREEN, 3.2 * BW / 3.2, -0.9, [(0, 0.05)] + [(t + 1, 0.35) for t in orbs_t[::3]] + [(t + 3, 0.1) for t in orbs_t[::3]] + [(BOOM, 1.2), (BOOM + 4, 0.0)], 2.0, y=BZ)

# ---------- estouro ----------
PIL = billboard_mat('pillar', (1.0, 0.9, 0.55), strength_=0.0)[0]
pg = PIL.node_tree.nodes['Math']
keys(pg.inputs[1], [(0, 0.0), (BOOM - 1, 0.0), (BOOM, 1.3), (BOOM + 6, 0.5), (N - 1, 0.25)])
pc = card(scr, 'pillar', PIL, 0, 2.5, 0.7, 0.9, 7)
for f, sx in [(BOOM, 0.3), (BOOM + 3, 1.1), (N - 1, 0.7)]:
    pc.scale = (sx, 7, 1); pc.keyframe_insert('scale', frame=f)
for k, (c, t0) in enumerate([(GOLD, BOOM), (CYAN, BOOM + 3), (GOLD, BOOM + 6)]):
    shockwave(scr, c, t0, t0 + 14, 0.4, 7, 2.0, 0.02, tilt=(0, 0, 0)).location = (0, 0.5, FLOOR + 0.02)
burst(scr, 70, [GOLD, CYAN, (1, 1, 1), GREEN], BOOM, N - 1, dist=(2, 7), size=(0.03, 0.06), strength_=5.0, seed=7, origin=(0, FLOOR + 1.0, 0.3), shape='cube', gravity=0.8)
glow(scr, 'flash', (1.0, 0.92, 0.7), 16, -1, [(0, 0.0), (BOOM - 1, 0.0), (BOOM + 1, 0.18), (BOOM + 6, 0.04), (N - 1, 0.02)], 1.6)
TS = 0.13 if not PORTRAIT else 0.072
TZ = 1.35 if not PORTRAIT else 1.7
lu, _ = pixtext('levelup', 'LEVEL UP!', TS, emit_mat('lum', GOLD, 2.4), -2.0, None, shadow=emit_mat('lush', (0.45, 0.12, 0.02), 1.0))
lu.location = scr(0, TZ, -2.0); scr.face(lu); lu.rotation_euler.x -= math.pi / 2
for f, sc in [(0, 0.0), (BOOM, 0.0), (BOOM + 2, 1.3), (BOOM + 4, 0.92), (BOOM + 7, 1.05), (BOOM + 10, 1.0), (N - 1, 1.04)]:
    lu.scale = (sc,) * 3; lu.keyframe_insert('scale', frame=f)
# atributos subindo
for k, (txt, col, x) in enumerate([('+5 ATK', (1.0, 0.4, 0.35), -2.2), ('+3 DEF', CYAN, 2.2), ('+10 HP', GREEN, 0.0)]):
    if PORTRAIT: x *= 0.55
    m = add_mat(f'st{k}', col, 0.0); t0 = BOOM + 5 + k * 3
    keys(strength(m), [(0, 0.0), (t0 - 1, 0.0), (t0, 3.0), (N - 1, 1.6)])
    st, _ = pixtext(f'stat{k}', txt, 0.045 if not PORTRAIT else 0.038, m, -1.5, None, shadow=emit_mat(f'stsh{k}', (0.02, 0.02, 0.05), 1.0))
    scr.face(st); st.rotation_euler.x -= math.pi / 2
    key(st, 'scale', 0, (0, 0, 0), 'CONSTANT'); key(st, 'scale', t0, (1, 1, 1), 'CONSTANT')
    for f, z in [(t0, 0.1), (t0 + 6, 0.55), (N - 1, 0.8)]:
        st.location = scr(x, z + (0.15 if k == 2 else -0.1), -1.5); st.keyframe_insert('location', frame=f)
camera_move(cam, [(0, 0.0), (BOOM - 1, 1.4), (BOOM + 2, 0.8), (N - 1, 1.4)], shake=(BOOM, BOOM + 7, 0.06))
still_or_anim(s, OUT)
