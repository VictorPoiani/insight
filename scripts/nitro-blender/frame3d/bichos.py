"""Bichos: capivara, panda, gato, coelho, raposa, shiba, urso, sapo, coruja, polvo, pinguim, axolote, abelha, pata, depresso."""
import math
from mathutils import Vector
from kit import *
from registry import frame

TAU = math.tau

def ripple(center, r0, r1, m, phase=0.0, z=0.0, squash=0.45):
    """anel de água que cresce e some (loop)"""
    ob = torus(center, 1.0, 0.004, m, line=False, mseg=8, scale=(1, squash, 1))
    def fn(t, f):
        u = (t + phase) % 1.0
        rr = r0 + (r1 - r0) * u
        key(ob, f, scale=(rr, rr * squash, 1 - u * 0.9))
    anim(fn); return ob

def steam(base, h, m, phase=0.0, sway=0.02, n=6):
    """fiapo de vapor que sobe e se desfaz"""
    pts = [(base[0] + math.sin(i * 1.3 + phase * 6) * sway, base[1] + h * i / (n - 1), base[2]) for i in range(n)]
    ob = tube(pts, 0.006, m, taper=[0.2, 1, 0.9, 0.7, 0.5, 0.2][:n], line=False, name='steam')
    b = ob.location.copy()
    def fn(t, f):
        u = (t + phase) % 1.0
        key(ob, f, loc=b + Vector((0, h * 0.5 * u, 0)), scale=(1 + 0.5 * u, 0.6 + 0.6 * u, 1) if u < 0.85 else (1.4, 1.1, 0.0001 + (1 - u) * 6))
    anim(fn); return ob

# ----------------------------------------------------------------------------- capivara
@frame('capivara')
def capivara():
    fur = mat('capfur', '#9c6c42', 0.75, sss=0.15); dark = mat('capdark', '#6b4528', 0.7)
    nose = mat('capnose', '#3d2a1f', 0.5)
    water = mat('water', '#5ec8d8', 0.05, alpha=0.55, coat=1.0)
    rim = mat('stone', '#8d8f99', 0.85)
    root = empty('cap_root', (-0.02, 0.27, 0.06)); root.scale = (1.5, 1.5, 1.5)
    # onsen: espelho d'água ovalado com pedras na borda (meio atrás da foto)
    pool = cyl((0.0, 0.262, -0.02), 0.2, 0.01, water, verts=64, line=False); pool.scale = (1.0, 0.32, 1)
    r_ = rng(4)
    for i in range(13):
        a = math.pi * (0.03 + 0.94 * i / 12)
        p = (math.cos(a) * 0.205, 0.262 + math.sin(a) * 0.07, -0.015)
        ball(p, r_.uniform(0.018, 0.026), rim, scale=(1.3, 0.8, 0.8))
    for k in range(3):
        ripple((0.02, 0.262, -0.012), 0.05, 0.19, mat('ripple', '#e8fbff', 0.3, alpha=0.6), phase=k / 3)
    # corpo
    body = blob([((-0.03, 0, 0), 0.07, (1.6, 0.85, 0.85)), ((0.05, 0.005, 0.0), 0.06, (1.0, 0.85, 0.85)),
                 ((0.105, 0.012, 0.01), 0.045, (1.25, 0.95, 0.9))], fur, name='capbody', parent=root)
    # focinho quadradão
    snout = box((0.148, 0.006, 0.012), (0.05, 0.05, 0.05), fur, bevel=0.35, parent=root)
    ball((0.172, 0.014, 0.036), 0.012, nose, scale=(0.8, 1, 0.6), parent=root, line=False)
    for sx in (-0.008, 0.008):
        ball((0.172 + sx * 0.0, 0.014 + sx, 0.042), 0.003, mat('nostril', '#1a110b'), line=False, parent=root)
    for dx in (0.092, 0.124):
        ball((dx, 0.036, 0.0), 0.012, dark, scale=(0.8, 1, 0.5), parent=root)          # orelhinhas
    eye((0.118, 0.022, 0.045), 0.008, parent=root, sleepy=True)
    blush((0.135, -0.002, 0.045), 0.01, parent=root)
    # toalhinha dobrada + laranja na cabeça
    towel = box((0.1, 0.07, 0.02), (0.05, 0.014, 0.035), mat('towel', '#f4f1ea', 0.9), bevel=0.4, parent=root, rot=(0, 0, 0.12))
    stripe = box((0.1, 0.07, 0.021), (0.051, 0.006, 0.036), mat('towelb', '#6fb7e0', 0.9), bevel=0.3, parent=root, rot=(0, 0, 0.12), line=False)
    orange = ball((0.104, 0.098, 0.024), 0.019, mat('orange', '#ff9a1f', 0.45, coat=0.4), parent=root)
    leaf = slab([(0, 0), (0.012, 0.006), (0.02, 0), (0.012, -0.004)], 0.002, mat('leaf', '#4caf50', 0.6), loc=(0.106, 0.116, 0.026), rot=(0, 0, 0.6), parent=root)
    # passarinho nas costas
    bird = empty('bird', (-0.05, 0.075, 0.04), parent=root)
    ball((0, 0, 0), 0.018, mat('bird', '#ffd23f', 0.5), scale=(1.2, 1, 1), parent=bird)
    ball((0.016, 0.013, 0.004), 0.013, mat('bird', '#ffd23f', 0.5), parent=bird)
    cone((0.031, 0.013, 0.006), 0.005, 0.0, 0.012, mat('beak', '#ff8c1a', 0.5), rot=(0, math.pi / 2, 0), parent=bird, line=False)
    eye((0.021, 0.018, 0.014), 0.0032, parent=bird)
    tw = slab([(0, 0), (-0.022, 0.009), (-0.02, -0.004)], 0.004, mat('bird', '#ffd23f'), loc=(-0.018, 0.002, 0.0), parent=bird)
    # animações: boia, respira, passarinho pula duas vezes
    bl, br = root.location.copy(), root.rotation_euler.copy()
    def fn(t, f):
        w = math.sin(t * TAU)
        key(root, f, loc=bl + Vector((0, 0.004 * w, 0)), rot=(br.x, br.y, 0.025 * math.sin(t * TAU + 0.8)))
        key(body, f, scale=(1 + 0.02 * math.sin(t * TAU * 2), 1 + 0.03 * math.sin(t * TAU * 2), 1))
        hop = max(0.0, math.sin(t * TAU * 2)) ** 2
        key(bird, f, loc=Vector((-0.05, 0.075 + 0.018 * hop, 0.04)), rot=(0, 0, 0.15 * hop))
    anim(fn)
    sm = mat('steam', '#ffffff', 0.9, alpha=0.35)
    for i, x in enumerate((-0.12, -0.02, 0.14)):
        steam((x, 0.3, 0.05), 0.07, sm, phase=i / 3)

# ----------------------------------------------------------------------------- utilidades de bicho
def cat_ear(loc, ang, outer, inner, size=0.07, parent=None, tuft='#fffaf3'):
    """orelha triangular arredondada apontando para cima (ang em rad, giro no plano da tela)"""
    root = empty('ear', loc, (0, 0, ang), parent=parent)
    tri = [(-0.5, 0), (-0.32, 0.55), (-0.08, 1.0), (0.1, 0.92), (0.5, 0)]
    slab([(x * size, y * size) for x, y in tri], size * 0.22, mat('ear_' + outer, outer, 0.6, sss=0.1), parent=root, bevel=0.45)
    tri2 = [(-0.3, 0.08), (-0.18, 0.5), (-0.04, 0.78), (0.06, 0.72), (0.3, 0.08)]
    slab([(x * size, y * size) for x, y in tri2], size * 0.1, mat('earin_' + inner, inner, 0.7, sss=0.3), loc=(0, 0, size * 0.16), parent=root, line=False, bevel=0.4)
    return root

def paw(loc, r, m, parent=None, rot=0.0, pads='#f7a8b8'):
    root = empty('paw', loc, (0, 0, rot), parent=parent)
    ball((0, 0, 0), r, m, scale=(1.15, 0.95, 0.75), parent=root)
    for i in range(3):
        a = math.radians(-30 + 30 * i)
        ball((math.sin(a) * r * 0.62, math.cos(a) * r * 0.55, r * 0.55), r * 0.22, mat('pad_' + pads, pads, 0.6), scale=(1, 1, 0.5), line=False, parent=root)
    ball((0, -r * 0.15, r * 0.62), r * 0.34, mat('pad_' + pads, pads, 0.6), scale=(1.2, 0.9, 0.45), line=False, parent=root)
    return root

def bubble(loc, r, phase=0.0, dy=0.12):
    m = mat('bubble', '#d9f6ff', 0.02, alpha=0.35, coat=1.0)
    b = ball(loc, r, m, line=False)
    ball((loc[0] - r * 0.35, loc[1] + r * 0.35, loc[2] + r * 0.8), r * 0.25, emit('glint', '#ffffff', 3.0), line=False, parent=None)
    rise_loop(b, dy, phase=phase, sway=0.008)
    return b

def butterfly(center, size, c1, c2, phase=0.0, path=(0.03, 0.02)):
    root = empty('bfly', center)
    wings = []
    for side in (-1, 1):
        w = empty('wing', (0, 0, 0), parent=root)
        up = [(side * x * size, y * size) for x, y in [(0, 0), (0.25, 0.55), (0.85, 0.75), (1.0, 0.35), (0.55, 0.05)]]
        dn = [(side * x * size, y * size) for x, y in [(0, 0), (0.45, -0.05), (0.75, -0.45), (0.4, -0.65), (0.1, -0.35)]]
        slab(up, size * 0.05, mat('bw1' + c1, c1, 0.5, sss=0.2), parent=w)
        slab(dn, size * 0.05, mat('bw2' + c2, c2, 0.5, sss=0.2), parent=w)
        ball((side * 0.55 * size, 0.38 * size, size * 0.04), size * 0.12, emit('bdot', '#fff6d6', 1.2), line=False, parent=w)
        wings.append((w, side))
    ball((0, 0, size * 0.05), size * 0.09, mat('bbody', '#3a2a22', 0.5), scale=(0.8, 3.0, 0.8), parent=root)
    b = Vector(center)
    def fn(t, f):
        a = (t + phase) * math.tau
        key(root, f, loc=b + Vector((path[0] * math.sin(a), path[1] * math.sin(2 * a), 0)), rot=(0, 0, 0.3 * math.sin(a)))
        flap = 0.15 + 1.1 * abs(math.sin(a * 4))
        for w, side in wings:
            key(w, f, rot=(0, side * flap, 0))
    anim(fn)
    return root

# ----------------------------------------------------------------------------- panda
@frame('panda')
def panda():
    white = mat('pwhite', '#f6f4f0', 0.7, sss=0.15); black = mat('pblack', '#2c2a2e', 0.6)
    root = empty('panda', (0.0, -0.272, 0.05))
    head = empty('phead', (0, 0, 0), parent=root)
    blob([((0, 0, 0), 0.105, (1.25, 0.95, 0.85))], white, name='phead_b', parent=head)
    for sx in (-1, 1):
        ball((sx * 0.088, 0.082, -0.03), 0.038, black, parent=head)                                    # orelhas
        ball((sx * 0.045, 0.012, 0.07), 0.03, black, scale=(1.0, 1.25, 0.5), rot=(0, 0, sx * 0.5), parent=head, line=False)  # manchas
        eye((sx * 0.045, 0.016, 0.088), 0.012, parent=head)
        blush((sx * 0.075, -0.025, 0.075), 0.013, parent=head)
        paw((sx * 0.118, 0.06, 0.1), 0.027, black, parent=root, rot=sx * 0.35, pads='#55505a')        # patas na borda
    ball((0, -0.012, 0.095), 0.012, black, scale=(1.3, 0.8, 0.7), parent=head, line=False)          # nariz
    # broto de bambu na boca
    shoot = empty('shoot', (0.012, -0.045, 0.1), (0, 0, -0.5), parent=head)
    cyl((0.05, 0, 0), 0.009, 0.1, mat('bamboo', '#7cc35a', 0.5), rot=(0, math.pi / 2, 0), parent=shoot)
    leaf((0.09, 0.005, 0.0), 0.05, mat('bleaf', '#4fa64a', 0.5), ang=0.6, parent=shoot)
    leaf((0.08, -0.005, 0.0), 0.04, mat('bleaf', '#4fa64a', 0.5), ang=-0.4, parent=shoot)
    # bambuzal à esquerda (atrás e na frente da foto)
    stalk = mat('bamboo', '#7cc35a', 0.5); node = mat('bnode', '#5a9a44', 0.5)
    for i, (deg, h, z) in enumerate([(232, 0.34, -0.04), (246, 0.3, 0.03), (258, 0.24, -0.02)]):
        p = polar(deg, 0.27)
        grp = empty('stalk', (p.x, p.y - 0.12, z))
        for k in range(4):
            cyl((0, k * h / 4 + h / 8, 0), 0.012 - i * 0.001, h / 4 - 0.006, stalk, rot=(math.pi / 2, 0, 0), parent=grp)
            cyl((0, k * h / 4 + h / 4, 0), 0.014 - i * 0.001, 0.006, node, rot=(math.pi / 2, 0, 0), parent=grp, line=False)
        for k in range(3):
            leaf((0, h * (0.45 + 0.25 * k), 0.01), 0.07, mat('bleaf', '#4fa64a'), ang=(0.5 if k % 2 else 2.6), parent=grp)
        wobble(grp, amp_rot=(0, 0, 0.03), phase=i * 0.2)
    butterfly(tuple(polar(55, 0.33, 0.07)), 0.045, '#ffb347', '#ff7f50', phase=0.1)
    def fn(t, f):
        chew = math.sin(t * math.tau * 4)
        key(head, f, loc=(0, 0.004 * math.sin(t * math.tau), 0), rot=(0, 0, 0.04 * math.sin(t * math.tau)))
        key(shoot, f, rot=(0, 0, -0.5 + 0.08 * chew))
    anim(fn)

# ----------------------------------------------------------------------------- gatinho de fita
@frame('cat-ribbon')
def cat_ribbon():
    orange, cream = '#f2a65a', '#fff3e4'
    ears = []
    for sx, outer in ((-1, orange), (1, cream)):
        p = polar(sx * 30, 0.245, -0.01)
        e = cat_ear((p.x, p.y, -0.01), -sx * 0.45, outer, '#ffb3c6', 0.1)
        ears.append(e)
    # laço com sininho na orelha direita
    bow = empty('bow', tuple(polar(36, 0.31, 0.03)), (0, 0, -0.3))
    pink = mat('ribbon', '#ff6fa3', 0.35, sss=0.2, coat=0.3)
    for sx in (-1, 1):
        slab([(0, 0), (sx * 0.045, 0.026), (sx * 0.05, -0.024)], 0.016, pink, parent=bow, bevel=0.5)
    ball((0, 0, 0.006), 0.012, pink, parent=bow)
    bell = ball((0, -0.022, 0.012), 0.011, mat('gold', '#ffcc33', 0.25, metal=0.9), parent=bow)
    # patinhas segurando a borda de baixo
    fur = mat('catfur', '#fff3e4', 0.7, sss=0.15); furo = mat('catfuro', '#f2a65a', 0.7, sss=0.15)
    paws = [paw(tuple(polar(170, 0.255, 0.06)), 0.032, furo, rot=0.25), paw(tuple(polar(190, 0.255, 0.06)), 0.032, fur, rot=-0.25)]
    # novelo rolando
    yarn = empty('yarn', tuple(polar(222, 0.3, 0.04)))
    ym = mat('yarn', '#9b7bff', 0.8)
    ball((0, 0, 0), 0.03, ym, parent=yarn)
    for k in range(5):
        torus((0, 0, 0), 0.03, 0.0025, mat('yarn2', '#b8a0ff', 0.8), rot=(k * 0.6, k * 0.9, 0), parent=yarn, line=False)
    fio = tube([(0.02, -0.02, 0), (0.06, -0.04, 0), (0.1, -0.03, 0), (0.13, -0.05, 0)], 0.0025, ym, parent=yarn, line=False)
    spin(yarn, 'Z', -1)
    # coraçõezinhos de ronron
    hm = mat('hearty', '#ff8fb1', 0.4, sss=0.3)
    for i in range(3):
        h = heart(tuple(polar(62 + i * 8, 0.3 + i * 0.02, 0.05)), 0.016 + 0.004 * i, hm)
        rise_loop(h, 0.08, phase=i / 3, sway=0.01)
    def fn(t, f):
        tw = max(0.0, math.sin(t * math.tau * 2)) ** 8
        for i, e in enumerate(ears):
            key(e, f, rot=(0, 0, e.rotation_euler.z if f == 0 else ears_base[i] + (0.18 * tw if i == 1 else 0.06 * math.sin(t * math.tau))))
        key(bow, f, rot=(0, 0, -0.3 + 0.15 * tw))
        for i, pw in enumerate(paws):
            key(pw, f, loc=paws_base[i] + Vector((0, 0.006 * max(0, math.sin((t + i * 0.5) * math.tau)), 0)))
    ears_base = [e.rotation_euler.z for e in ears]; paws_base = [p.location.copy() for p in paws]
    anim(fn)

# ----------------------------------------------------------------------------- coelhinho algodão
@frame('bunny-daisy')
def bunny_daisy():
    fur = mat('bunfur', '#fbf7f2', 0.8, sss=0.2)
    ears = []
    for sx in (-1, 1):
        p = polar(sx * 18, 0.22, -0.03)
        e = empty('bear', (p.x, p.y, -0.03), (0, 0, -sx * 0.25))
        blob([((0, 0.06, 0), 0.05, (0.55, 1.9, 0.5)), ((0, 0.13, 0), 0.04, (0.6, 1.2, 0.5))], fur, parent=e, name='ear')
        ball((0, 0.08, 0.018), 0.03, mat('earpink', '#ffc4d6', 0.7, sss=0.3), scale=(0.45, 2.2, 0.3), parent=e, line=False)
        ears.append(e)
    # coroa de margaridas no topo (na frente)
    for i in range(7):
        deg = -36 + 12 * i
        d = daisy(tuple(polar(deg, 0.262, 0.05)), 0.024 if i % 2 else 0.02, rot=i)
        wobble(d, amp_rot=(0, 0, 0.12), phase=i * 0.13)
    for i in range(6):
        deg = -30 + 12 * i
        leaf(tuple(polar(deg, 0.255, 0.035)), 0.03, mat('dleaf', '#7cc35a', 0.6), ang=math.radians(-deg) + (0.3 if i % 2 else 2.8))
    # joaninha passeando na coroa
    lb = empty('ladybug', (0, 0, 0))
    ball((0, 0, 0), 0.012, mat('lbred', '#e53935', 0.3, coat=0.8), scale=(1, 1.15, 0.7), parent=lb)
    ball((0, 0.013, 0.002), 0.006, mat('lbk', '#222222', 0.4), parent=lb)
    for d in ((-0.005, 0.0), (0.005, -0.004), (0.0, -0.007)):
        ball((d[0], d[1], 0.008), 0.0025, mat('lbk', '#222222'), line=False, parent=lb)
    def lbf(t, f):
        deg = -40 + 80 * (0.5 - 0.5 * math.cos(t * math.tau))
        p = polar(deg, 0.285, 0.07)
        key(lb, f, loc=p, rot=(0, 0, math.radians(-deg) + (-math.pi / 2 if math.sin(t * math.tau) > 0 else math.pi / 2)))
    anim(lbf)
    # cenoura mordiscada embaixo à direita
    car = empty('carrot', tuple(polar(140, 0.3, 0.05)), (0, 0, 0.9))
    cone((0, 0, 0), 0.02, 0.006, 0.09, mat('carrot', '#ff8a1e', 0.5), rot=(math.pi / 2, 0, 0), parent=car)
    for k in range(3):
        leaf((0, 0.045, 0.0), 0.04, mat('dleaf', '#7cc35a'), ang=math.pi / 2 + (k - 1) * 0.4, parent=car)
    wobble(car, amp_rot=(0, 0, 0.08))
    eb = [e.rotation_euler.z for e in ears]
    def fn(t, f):
        for i, e in enumerate(ears):
            key(e, f, rot=(0, 0, eb[i] + 0.07 * math.sin((t + i * 0.25) * math.tau)))
    anim(fn)

# ----------------------------------------------------------------------------- raposa do santuário
@frame('fox-shrine')
def fox_shrine():
    ears = []
    for sx in (-1, 1):
        p = polar(sx * 32, 0.245, -0.01)
        e = cat_ear((p.x, p.y, -0.01), -sx * 0.35, '#f07a2a', '#fff1e0', 0.11)
        ball((0, 0.1, 0.01), 0.014, mat('foxtip', '#3a2418', 0.6), scale=(1, 1, 0.6), parent=e, line=False)
        ears.append(e)
    # corda sagrada (shimenawa) trançada no alto, de orelha a orelha, com papéis shide em zigue-zague
    rope_w, rope_r = mat('rope_w', '#fdfbf6', 0.8), mat('rope_r', '#d83a3a', 0.6)
    pts = [tuple(polar(d, 0.262, 0.05)) for d in range(-34, 35, 17)]
    tube(pts, 0.011, rope_w, name='rope1', twist=0.0)
    for k in range(17):
        d = -32 + k * 4
        ball(tuple(polar(d, 0.262, 0.062)), 0.006, rope_r, scale=(1.4, 0.7, 0.6), rot=(0, 0, math.radians(-d) + 0.7), line=False)
    for k, d in enumerate((-20, 0, 20)):
        p0 = polar(d, 0.255, 0.065)
        sh = empty('shide', tuple(p0), (0, 0, math.radians(-d)))
        zig = [(0, 0), (0.012, 0), (0.012, -0.014), (0.004, -0.014), (0.004, -0.028), (0.016, -0.028), (0.016, -0.045), (0.006, -0.045),
               (0.006, -0.03), (-0.004, -0.03), (-0.004, -0.016), (-0.006, -0.016)]
        slab(zig, 0.002, mat('paper', '#ffffff', 0.9), parent=sh, bevel=0.2)
        wobble(sh, amp_rot=(0.25, 0, 0.08), phase=k * 0.3)
    # fogos-fátuos azuis (kitsunebi)
    for i, (deg, r) in enumerate([(250, 0.31), (285, 0.34), (95, 0.33), (115, 0.3)]):
        p = polar(deg, r, 0.06)
        fl = empty('kfire', tuple(p))
        ball((0, 0, 0), 0.016, emit('kitsune', '#3aa7ff', 3.0), scale=(1, 1.1, 1), line=False, parent=fl)
        cone((0, 0.022, 0), 0.013, 0.0, 0.04, emit('kitsune', '#3aa7ff', 3.0), rot=(-math.pi / 2, 0, 0), line=False, parent=fl)
        ball((0, 0.002, 0.012), 0.008, emit('kitsune2', '#e6f7ff', 6.0), line=False, parent=fl)
        ball((0, 0.008, -0.01), 0.034, mat('kglow', '#58b8ff', 0.9, alpha=0.18, emit=2.0), line=False, parent=fl)
        float_loop(fl, amp=(0.006, 0.012, 0), phase=i * 0.25)
    # folhas de bordo caindo
    maple = [(0, 1), (0.25, 0.55), (0.55, 0.75), (0.45, 0.35), (0.9, 0.25), (0.45, 0.0), (0.3, -0.35), (0, -0.15), (-0.3, -0.35), (-0.45, 0.0), (-0.9, 0.25), (-0.45, 0.35), (-0.55, 0.75), (-0.25, 0.55)]
    for i in range(4):
        p = polar(70 + 60 * i, 0.36, 0.05)
        lf = slab([(x * 0.022, y * 0.022) for x, y in maple], 0.003, mat('maple', '#e2452c' if i % 2 else '#f08a24', 0.6), loc=tuple(p))
        b = lf.location.copy()
        def fn(t, f, lf=lf, b=b, i=i):
            u = (t + i / 4) % 1
            key(lf, f, loc=b + Vector((0.03 * math.sin(u * math.tau * 2), -0.12 * u, 0)), rot=(0.6 * math.sin(u * 6), 0, u * 4), scale=math.sin(math.pi * u) ** 0.4 + 0.0001)
        anim(fn)
    eb = [e.rotation_euler.z for e in ears]
    def fn(t, f):
        tw = max(0.0, math.sin(t * math.tau * 2 + 1)) ** 10
        for i, e in enumerate(ears):
            key(e, f, rot=(0, 0, eb[i] + (0.15 * tw if i == 0 else 0.03 * math.sin(t * math.tau))))
    anim(fn)

# ----------------------------------------------------------------------------- soneca do shiba
@frame('shiba-nap')
def shiba_nap():
    tan, cream = mat('shiba', '#e8954a', 0.7, sss=0.15), mat('shibac', '#fff3e2', 0.7, sss=0.15)
    root = empty('shiba', (0.0, 0.272, 0.05))
    body = blob([((-0.04, 0, 0), 0.075, (1.7, 0.75, 0.8)), ((0.07, 0.005, 0), 0.06, (1.0, 0.9, 0.9))], tan, name='sbody', parent=root)
    ball((0.0, -0.02, 0.04), 0.05, cream, scale=(1.8, 0.5, 0.5), parent=root, line=False)
    head = empty('shead', (0.1, 0.01, 0.02), parent=root)
    blob([((0, 0, 0), 0.055, (1.1, 0.95, 0.9)), ((0.045, -0.015, 0.01), 0.03, (1.1, 0.8, 0.8))], tan, name='shead_b', parent=head)
    ball((0.035, -0.022, 0.04), 0.03, cream, scale=(1.3, 0.8, 0.6), parent=head, line=False)
    ball((0.075, -0.012, 0.03), 0.009, mat('snose', '#2a1d17', 0.3), parent=head, line=False)
    for sx, dx in ((-1, -0.025), (1, 0.03)):
        cat_ear((dx, 0.04, -0.005), -0.25 * sx, '#e8954a', '#fff1e0', 0.045, parent=head)
    eye((0.005, 0.01, 0.05), 0.009, parent=head, sleepy=True); eye((0.04, 0.012, 0.045), 0.008, parent=head, sleepy=True)
    blush((0.03, -0.01, 0.05), 0.009, parent=head)
    # bandana azul com bolinhas
    band = mat('bandana', '#3f7fe0', 0.5)
    slab([(-0.03, 0.01), (0.03, 0.01), (0.0, -0.035)], 0.008, band, loc=(-0.02, -0.035, 0.045), parent=head)
    # rabo enrolado
    tail = tube([(-0.15, 0.0, 0), (-0.17, 0.03, 0.01), (-0.15, 0.055, 0.02), (-0.125, 0.045, 0.025), (-0.135, 0.03, 0.03)], 0.016, tan, taper=[1, 1, 0.9, 0.7, 0.4], parent=root)
    # bolha de soneca
    bub = ball((0.085, -0.03, 0.05), 0.02, mat('snot', '#cfefff', 0.02, alpha=0.45, coat=1.0), line=False, parent=root)
    def fn(t, f):
        br = math.sin(t * math.tau)
        key(body, f, scale=(1, 1 + 0.04 * br, 1 + 0.03 * br))
        key(head, f, loc=(0.1, 0.01 + 0.003 * br, 0.02))
        sb = 0.3 + 0.9 * (0.5 + 0.5 * br)
        key(bub, f, loc=(0.085 + 0.012 * sb, -0.03, 0.05), scale=sb)
        key(tail, f, rot=(0, 0, 0.05 * math.sin(t * math.tau * 2)))
    anim(fn)

# ----------------------------------------------------------------------------- ursinho do mel
@frame('bear-honey')
def bear_honey():
    fur = mat('bearfur', '#a86a3d', 0.75, sss=0.15); muz = mat('bearmuz', '#e9c49a', 0.7)
    root = empty('bear', (0.0, -0.315, 0.06)); root.scale = (1.5,) * 3
    # ursinho sentado embaixo do avatar, abraçando o pote
    blob([((0.01, -0.03, -0.03), 0.08, (1.3, 0.95, 0.8))], fur, parent=root, name='bearbody')
    bh = empty('bhead', (-0.035, -0.06, 0.04), (0, 0, 0.0), parent=root)
    blob([((0, 0, 0), 0.05, (1.05, 0.95, 0.9))], fur, parent=bh, name='bearhead')
    for ex in (-1, 1):
        ball((ex * 0.036, 0.04, -0.004), 0.017, fur, scale=(1, 1, 0.6), parent=bh)
        ball((ex * 0.036, 0.042, 0.006), 0.009, muz, scale=(1, 1, 0.4), parent=bh, line=False)
    ball((0.0, -0.018, 0.032), 0.017, muz, scale=(1.3, 0.85, 0.5), parent=bh, line=False)
    ball((0.0, -0.01, 0.042), 0.006, mat('bearnose', '#3a2420', 0.3), scale=(1.3, 0.9, 0.7), parent=bh, line=False)
    eye((-0.019, 0.008, 0.04), 0.0065, parent=bh)
    eye((0.019, 0.008, 0.04), 0.0065, parent=bh)
    blush((-0.03, -0.006, 0.034), 0.006, parent=bh); blush((0.03, -0.006, 0.034), 0.006, parent=bh)
    for sx in (-1, 1):
        paw((0.045 + sx * 0.05, -0.005, 0.07), 0.026, fur, parent=root, rot=sx * 0.4, pads='#e9c49a')
    pot = empty('pot', (0.05, 0.01, 0.05), parent=root)
    cyl((0, 0, 0), 0.042, 0.06, mat('potc', '#e0a84a', 0.35, coat=0.6), rot=(math.pi / 2, 0, 0), parent=pot, bevel=0.01)
    torus((0, 0.03, 0), 0.04, 0.007, mat('potrim', '#c98a2e', 0.4), rot=(math.pi / 2, 0, 0), parent=pot)
    box((0, -0.002, 0.042), (0.045, 0.03, 0.004), mat('label', '#fff4d6', 0.8), bevel=0.2, parent=pot)
    # favo hexagonal no rótulo
    for i in range(3):
        cyl(((i - 1) * 0.012, -0.002, 0.045), 0.006, 0.002, mat('comb', '#f2b630', 0.4), rot=(0, 0, 0), verts=6, parent=pot, line=False)
    honey = mat('honey', '#ffb81c', 0.1, trans=0.4, sss=0.3, coat=1.0)
    ball((0, 0.03, 0.0), 0.04, honey, scale=(1, 0.3, 1), parent=pot, line=False)
    spoon = empty('spoon', (0.02, 0.05, 0.02), (0, 0, -0.35), parent=pot)
    cyl((0, 0.05, 0), 0.004, 0.1, mat('wood', '#b07a45', 0.6), rot=(math.pi / 2, 0, 0), parent=spoon)
    ball((0, 0.1, 0), 0.012, mat('wood', '#b07a45'), scale=(1, 1.4, 0.5), parent=spoon)
    drip = ball((0.0, 0.0, 0.0), 0.007, honey, scale=(1, 1.6, 1), parent=pot, line=False)
    # abelhas rondando
    bees = []
    for i in range(2):
        bee = empty('bee', (0, 0, 0))
        ball((0, 0, 0), 0.014, mat('beey', '#ffd23f', 0.4), scale=(1.3, 1, 1), parent=bee)
        for k in (-1, 1):
            box((k * 0.005, 0, 0.0), (0.004, 0.026, 0.026), mat('beek', '#2b2118', 0.5), bevel=0.4, parent=bee, line=False)
        wings = [slab(leaf_pts(0.018, 0.5), 0.002, mat('beew', '#e8f6ff', 0.1, alpha=0.6), loc=(0, 0.008, 0.012), rot=(0, 0, math.pi / 2 + s_ * 0.5), parent=bee, line=False) for s_ in (-1, 1)]
        bees.append((bee, wings))
        orbit_loop(bee, tuple(polar(180, 0.2, 0.09)), 0.13, 0.06, phase=i * 0.5, turns=1)
    def fn(t, f):
        u = (t * 2) % 1
        key(bh, f, rot=(0, 0, 0.1 * math.sin(t * math.tau)))
        key(drip, f, loc=(0.0, -0.035 - 0.03 * u, 0.0), scale=(1 - u * 0.5, 1.6 + u, 1 - u * 0.5))
        key(spoon, f, rot=(0, 0, -0.35 + 0.08 * math.sin(t * math.tau)))
        for bee, wings in bees:
            for k, w in enumerate(wings):
                key(w, f, rot=(0.9 * math.sin(f * 2.2), 0, math.pi / 2 + (-1 if k == 0 else 1) * 0.5))
    anim(fn)

# ----------------------------------------------------------------------------- sapo rei
@frame('frog-king')
def frog_king():
    green = mat('frog', '#5cbf4a', 0.45, sss=0.2, coat=0.4); belly = mat('frogb', '#d9f2b4', 0.6)
    root = empty('frog', (0.0, 0.29, 0.06))
    pad = cyl((0, -0.02, -0.07), 0.12, 0.012, mat('lily', '#3d9e4f', 0.6), verts=48, parent=root); pad.scale = (1, 0.4, 1)
    body = blob([((0, 0, 0), 0.06, (1.25, 0.95, 0.9)), ((0, 0.04, 0.01), 0.05, (1.3, 0.85, 0.9))], green, name='fbody', parent=root)
    ball((0, -0.01, 0.04), 0.04, belly, scale=(1.1, 0.8, 0.5), parent=root, line=False)
    for sx in (-1, 1):
        ball((sx * 0.035, 0.075, 0.01), 0.022, green, parent=root)
        eye((sx * 0.035, 0.078, 0.03), 0.011, parent=root)
        ball((sx * 0.07, -0.04, 0.03), 0.02, green, scale=(1.5, 0.7, 0.7), parent=root)
    smile = tube([(-0.025, 0.035, 0.05), (0, 0.025, 0.055), (0.025, 0.035, 0.05)], 0.0025, mat('ink', '#2b1a17'), line=False, parent=root)
    throat = ball((0, 0.02, 0.045), 0.02, mat('throat', '#ffe7a8', 0.4, sss=0.3), scale=(1.2, 0.8, 0.6), parent=root, line=False)
    # capa vermelha e coroa
    cape = mat('cape', '#c62828', 0.5, sss=0.1)
    slab([(-0.05, 0.06), (0.05, 0.06), (0.085, -0.045), (0.0, -0.06), (-0.085, -0.045)], 0.008, cape, loc=(0, 0, -0.04), parent=root)
    crown = empty('crown', (0, 0.105, 0.02), parent=root)
    gold = mat('gold', '#ffcc33', 0.25, metal=0.9)
    cyl((0, 0, 0), 0.026, 0.012, gold, rot=(math.pi / 2, 0, 0), parent=crown)
    for k in range(5):
        x = -0.022 + k * 0.011
        cone((x, 0.012, 0.0), 0.006, 0.0, 0.016, gold, rot=(-math.pi / 2, 0, 0), parent=crown)
    ball((0, 0.0, 0.026), 0.005, mat('ruby', '#e02040', 0.1, coat=1.0), parent=crown, line=False)
    # lótus e mosquinha
    lotus = empty('lotus', (0.13, -0.03, 0.0), parent=root)
    for k in range(6):
        slab(leaf_pts(0.03, 0.4), 0.006, mat('lotus', '#ff9ec7', 0.5, sss=0.3), rot=(0, 0, math.pi / 2 + (k - 2.5) * 0.35), parent=lotus)
    ball((0, 0.005, 0.006), 0.006, mat('lotusc', '#ffd23f'), parent=lotus, line=False)
    fly = empty('fly', (0, 0, 0))
    ball((0, 0, 0), 0.006, mat('flyb', '#2b2b33', 0.4), parent=fly)
    for s_ in (-1, 1):
        slab(leaf_pts(0.01, 0.5), 0.001, mat('beew', '#e8f6ff', 0.1, alpha=0.6), loc=(0, 0.003, 0.004), rot=(0, 0, math.pi / 2 + s_ * 0.6), parent=fly, line=False)
    orbit_loop(fly, (0.0, 0.33, 0.1), 0.14, 0.05, turns=1)
    def fn(t, f):
        puff = max(0.0, math.sin(t * math.tau * 2)) ** 2
        key(throat, f, scale=(1.2 * (1 + 0.6 * puff), 0.8 * (1 + 0.6 * puff), 0.6 * (1 + puff)))
        key(root, f, loc=(0, 0.29 + 0.003 * math.sin(t * math.tau), 0.06))
        key(crown, f, rot=(0, 0, 0.06 * math.sin(t * math.tau)))
    anim(fn)

# ----------------------------------------------------------------------------- corujinha leitora
@frame('owl-reader')
def owl_reader():
    brown = mat('owl', '#9a6a44', 0.7, sss=0.1); face = mat('owlface', '#f3dcc0', 0.7); belly = mat('owlb', '#e8c9a0', 0.7)
    root = empty('owl', tuple(polar(36, 0.33, 0.06))); root.scale = (1.4,) * 3
    body = blob([((0, 0, 0), 0.06, (1.0, 1.15, 0.85)), ((0, 0.06, 0.0), 0.05, (1.15, 0.95, 0.85))], brown, name='owlb', parent=root)
    ball((0, -0.01, 0.04), 0.045, belly, scale=(0.9, 1.1, 0.4), parent=root, line=False)
    head = empty('owlh', (0, 0.06, 0.02), parent=root)
    for sx in (-1, 1):
        ball((sx * 0.025, 0.0, 0.035), 0.026, face, scale=(1, 1, 0.45), parent=head, line=False)
        torus((sx * 0.025, 0.0, 0.05), 0.018, 0.0025, mat('glasses', '#3a2a22', 0.3, metal=0.6), parent=head, line=False)   # óculos
        eye((sx * 0.025, 0.0, 0.052), 0.011, parent=head)
        cone((sx * 0.045, 0.045, 0.0), 0.012, 0.0, 0.028, brown, rot=(-math.pi / 2, sx * 0.5, 0), parent=head)       # tufos
    cone((0, -0.018, 0.055), 0.007, 0.0, 0.016, mat('owlbeak', '#f2a531', 0.4), rot=(math.pi / 2 + 0.6, 0, 0), parent=head, line=False)
    # livro aberto nas asas
    book = empty('book', (0, -0.035, 0.07), (0.25, 0, 0), parent=root)
    cover = mat('bookc', '#b23a48', 0.5)
    pages = []
    for sx in (-1, 1):
        box((sx * 0.032, 0, -0.004), (0.064, 0.05, 0.005), cover, rot=(0, -sx * 0.18, 0), bevel=0.2, parent=book)
        pg = box((sx * 0.03, 0, 0.002), (0.058, 0.044, 0.006), mat('page', '#fff8e8', 0.9), rot=(0, -sx * 0.18, 0), bevel=0.2, parent=book)
        for k in range(4):
            box((sx * 0.03, 0.012 - k * 0.008, 0.0065), (0.04, 0.002, 0.001), mat('text', '#8c7b6b', 0.9), rot=(0, -sx * 0.18, 0), bevel=0, parent=book, line=False)
    flip = empty('flip', (0, 0, 0.004), parent=book)
    box((0.028, 0, 0), (0.056, 0.042, 0.001), mat('page', '#fff8e8'), bevel=0, parent=flip)
    for sx in (-1, 1):
        ball((sx * 0.05, -0.03, 0.06), 0.02, brown, scale=(0.8, 1.3, 0.6), parent=root)     # asas segurando
    # lua e pilha de livros
    moon = empty('moon', tuple(polar(-48, 0.33, 0.02)))
    blob([((0, 0, 0), 0.03), ((0.016, 0.01, 0.0), 0.028, None, True)], mat('moon', '#ffe58a', 0.5, emit=0.6), parent=moon, name='moonb')
    float_loop(moon, amp=(0, 0.006, 0), rot=(0, 0, 0.1))
    for i in range(3):
        ball(tuple(polar(-70 + i * 14, 0.37, 0.0)), 0.004, emit('star', '#fff6c8', 4.0), line=False)
    stack = empty('stack', tuple(polar(232, 0.31, 0.05))); stack.scale = (1.3,) * 3
    for k, c in enumerate(['#3b82f6', '#22c55e', '#ef4444']):
        box((0.004 * (k % 2), k * 0.017, 0), (0.07, 0.015, 0.05), mat('bk' + c, c, 0.5), bevel=0.15, parent=stack, rot=(0, 0, 0.05 * (-1) ** k))
        box((0.004 * (k % 2) + 0.002, k * 0.017, 0.0), (0.066, 0.011, 0.052), mat('page', '#fff8e8'), bevel=0.1, parent=stack, rot=(0, 0, 0.05 * (-1) ** k), line=False)
    def fn(t, f):
        blink = 1.0 if (t * 2) % 1 > 0.08 else 0.15
        key(head, f, rot=(0, 0, 0.1 * math.sin(t * math.tau)))
        for ch in head.children:
            if ch.name.startswith('eye'):
                key(ch, f, scale=(1, 1.15 * blink, 0.6))
        u = t % 1
        key(flip, f, rot=(0, -math.pi * (u if u < 0.5 else 0.5) * 2 if u < 0.5 else -math.pi, 0))
    anim(fn)

# ----------------------------------------------------------------------------- polvo abraço
@frame('octopus-hug')
def octopus_hug():
    pink = mat('octo', '#ff6f8e', 0.45, sss=0.3, coat=0.3); cup = mat('cup', '#ffc2cf', 0.6)
    head = empty('octoh', tuple(polar(-38, 0.3, 0.04)))
    blob([((0, 0.01, 0), 0.075, (1.0, 1.1, 0.95)), ((0, -0.04, 0.0), 0.055, (1.2, 0.7, 0.9))], pink, name='octob', parent=head)
    for sx in (-1, 1):
        eye((sx * 0.028, -0.02, 0.06), 0.012, parent=head)
        blush((sx * 0.048, -0.04, 0.055), 0.011, parent=head)
    tube([(-0.012, -0.045, 0.065), (0, -0.05, 0.068), (0.012, -0.045, 0.065)], 0.0025, mat('ink', '#2b1a17'), line=False, parent=head)
    for k in range(4):
        ball((-0.03 + k * 0.022, 0.05, 0.045), 0.006, cup, line=False, parent=head)
    # tentáculos abraçando a foto: alternam na frente e atrás
    arms = []
    specs = [(-58, 40, 1), (-25, 70, -1), (-70, -130, 1), (-90, -175, -1), (-10, 110, 1)]
    for i, (d0, d1, side) in enumerate(specs):
        n = 9
        pts, tap = [], []
        for k in range(n):
            u = k / (n - 1)
            d = d0 + (d1 - d0) * u
            r = 0.258 + 0.015 * math.sin(u * math.pi * 2 + i)
            z = side * 0.03 * math.sin(u * math.pi) if k > 0 else 0.02
            pts.append(tuple(polar(d, r, z))); tap.append(1.0 - 0.8 * u)
        arm = tube(pts, 0.022, pink, taper=tap, name='arm')
        for k in range(1, n - 1, 1):
            u = k / (n - 1); d = d0 + (d1 - d0) * u
            ball(tuple(polar(d, 0.258 + 0.015 * math.sin(u * math.pi * 2 + i) - 0.012 * (1 - u), side * 0.03 * math.sin(u * math.pi) + 0.018 * (1 - 0.7 * u))),
                 0.006 * (1 - 0.6 * u), cup, scale=(1, 1, 0.5), line=False)
        arms.append(arm)
    for i in range(3):
        bubble(tuple(polar(20 + i * 12, 0.33, 0.06)), 0.01 + i * 0.003, phase=i / 3, dy=0.1)
    hb = head.location.copy()
    def fn(t, f):
        w = math.sin(t * math.tau)
        key(head, f, loc=hb + Vector((0, 0.005 * w, 0)), rot=(0, 0, 0.06 * w), scale=(1 + 0.03 * w, 1 - 0.03 * w, 1))
        for i, a in enumerate(arms):
            key(a, f, rot=(0, 0, 0.018 * math.sin((t + i * 0.2) * math.tau)))
    anim(fn)

# ----------------------------------------------------------------------------- pinguim de cachecol
@frame('penguin-scarf')
def penguin_scarf():
    snow = mat('snow', '#f4f8ff', 0.6, sss=0.4)
    # monte de neve sobre o topo da foto
    for i in range(14):
        d = -62 + i * 9.5
        ball(tuple(polar(d, 0.252, 0.02)), 0.03 + 0.01 * math.sin(i * 1.7), snow, scale=(1.3, 0.75, 0.6), line=(i % 3 == 0))
    root = empty('peng', tuple(polar(128, 0.29, 0.07)))
    black = mat('pblack', '#2c2a2e', 0.55); white = mat('pwhite', '#f6f4f0', 0.7, sss=0.15)
    body = blob([((0, 0, 0), 0.06, (0.95, 1.25, 0.85)), ((0, 0.065, 0.0), 0.045)], black, name='pbody', parent=root)
    ball((0, -0.005, 0.035), 0.048, white, scale=(0.85, 1.15, 0.5), parent=root, line=False)
    ball((0, 0.06, 0.03), 0.036, white, scale=(1.0, 0.85, 0.5), parent=root, line=False)
    for sx in (-1, 1):
        eye((sx * 0.016, 0.068, 0.058), 0.008, parent=root)
        blush((sx * 0.03, 0.05, 0.05), 0.008, parent=root)
        ball((sx * 0.025, -0.08, 0.03), 0.016, mat('pfeet', '#ffa53a', 0.5), scale=(1.4, 0.6, 0.6), parent=root)
    wings = [ball((sx * 0.06, 0.0, 0.0), 0.026, black, scale=(0.5, 1.4, 0.7), rot=(0, 0, sx * 0.3), parent=root) for sx in (-1, 1)]
    cone((0, 0.05, 0.065), 0.008, 0.0, 0.016, mat('pbeak', '#ffa53a', 0.4), rot=(math.pi / 2, 0, 0), parent=root, line=False)
    # gorro vermelho com pompom e cachecol listrado
    red = mat('hat', '#e53935', 0.7)
    blob([((0, 0.1, 0.0), 0.04, (1.15, 0.7, 1.0)), ((0.012, 0.125, 0.0), 0.026)], red, parent=root, name='hat')
    torus((0, 0.09, 0.0), 0.038, 0.009, white, rot=(math.pi / 2, 0, 0), parent=root)
    pom = ball((0.02, 0.15, 0.0), 0.014, white, parent=root)
    torus((0, 0.03, 0.0), 0.04, 0.012, red, rot=(math.pi / 2 + 0.1, 0, 0), parent=root)
    tail = box((0.03, 0.0, 0.045), (0.022, 0.06, 0.01), red, rot=(0, 0, -0.25), bevel=0.3, parent=root)
    # flocos caindo
    flake = emit('flake', '#ffffff', 2.5)
    for i in range(10):
        p = polar(-80 + i * 18, 0.33 + 0.03 * (i % 3), 0.06)
        fl = slab(star_pts(0.008, 0.003, 6), 0.002, flake, loc=tuple(p), line=False)
        b = fl.location.copy()
        def fn(t, f, fl=fl, b=b, i=i):
            u = (t + i / 10) % 1
            key(fl, f, loc=b + Vector((0.01 * math.sin(u * math.tau * 2 + i), -0.08 * u, 0)), rot=(0, 0, u * 3), scale=math.sin(math.pi * u) ** 0.5 + 0.0001)
        anim(fn)
    rb = root.location.copy()
    def fn(t, f):
        w = math.sin(t * math.tau * 2)
        key(root, f, loc=rb + Vector((0, 0.003 * abs(w), 0)), rot=(0, 0, 0.12 * w))
        key(tail, f, rot=(0, 0, -0.25 + 0.2 * w))
        for k, wg in enumerate(wings):
            key(wg, f, rot=(0, 0, (-1 if k == 0 else 1) * (0.3 + 0.25 * max(0, w))))
        key(pom, f, loc=(0.02 + 0.004 * w, 0.15, 0.0))
    anim(fn)

# ----------------------------------------------------------------------------- axolote
@frame('axolotl')
def axolotl():
    pink = mat('axo', '#ffa6c9', 0.35, sss=0.4, coat=0.5); gill = mat('gill', '#ff5c9a', 0.4, sss=0.4)
    # corpo deitado sobre a borda de cima-esquerda, rabo descendo pela esquerda
    n = 10; pts, tap = [], []
    for k in range(n):
        u = k / (n - 1); d = 40 - 150 * u
        pts.append(tuple(polar(d, 0.262 + 0.01 * math.sin(u * 3), 0.03))); tap.append(1.0 - 0.75 * u ** 1.4)
    body = tube(pts, 0.032, pink, taper=tap, name='axobody')
    fin = tube([tuple(polar(-40 - 70 * u, 0.29, 0.0)) for u in (0, 0.3, 0.6, 1.0)], 0.01, mat('fin', '#ffd1e3', 0.4, sss=0.4, alpha=0.8), taper=[0.3, 1, 1, 0.2], line=False)
    head = empty('axoh', tuple(polar(52, 0.27, 0.05)), (0, 0, -0.5))
    blob([((0, 0, 0), 0.055, (1.35, 1.0, 0.9))], pink, name='axohead', parent=head)
    for sx in (-1, 1):
        eye((sx * 0.03, 0.006, 0.045), 0.009, parent=head)
        blush((sx * 0.045, -0.014, 0.04), 0.009, parent=head)
        for k in range(3):
            g = empty('g', (sx * 0.065, 0.015 - k * 0.018, 0.0), (0, 0, sx * (-0.5 + k * 0.5) + (0 if sx > 0 else math.pi)), parent=head)
            tube([(0, 0, 0), (0.02, 0.003, 0), (0.038, 0, 0)], 0.006, gill, taper=[1, 0.8, 0.35], parent=g)
            for j in range(3):
                ball((0.012 + j * 0.01, 0.006, 0), 0.004, gill, scale=(0.6, 1.4, 0.6), parent=g, line=False)
    tube([(-0.012, -0.022, 0.05), (0, -0.026, 0.052), (0.012, -0.022, 0.05)], 0.0022, mat('ink', '#2b1a17'), line=False, parent=head)
    for i in range(4):
        bubble(tuple(polar(70 + i * 10, 0.33, 0.06)), 0.009 + 0.003 * (i % 2), phase=i / 4)
    gills = [c for c in head.children if c.name.startswith('g')]
    gb = [g.rotation_euler.z for g in gills]
    def fn(t, f):
        for i, g in enumerate(gills):
            key(g, f, rot=(0, 0, gb[i] + 0.18 * math.sin(t * math.tau * 2 + i)))
        key(head, f, rot=(0, 0, -0.5 + 0.06 * math.sin(t * math.tau)))
        key(fin, f, rot=(0, 0, 0.02 * math.sin(t * math.tau)))
    anim(fn)

# ----------------------------------------------------------------------------- abelhinha dorminhoca (voxel)
def voxel(loc, size, m, parent=None):
    return box(loc, (size, size, size), m, bevel=0.08, line=False, parent=parent, seg=1)

@frame('sleepy-bee')
def sleepy_bee():
    v = 0.014
    vine = mat('vine', '#4f9e3a', 0.6); vine2 = mat('vine2', '#6cc24a', 0.6)
    flowers = ['#ffd23f', '#ff8fd1', '#8fd3ff', '#c792ff']
    # trepadeira de voxels contornando a foto
    for i in range(96):
        d = i * 360 / 96
        p = polar(d, 0.264 + 0.008 * math.sin(i * 0.9), 0.02)
        voxel((round(p.x / v) * v, round(p.y / v) * v, 0.02), v, vine if i % 3 else vine2)
        if i % 6 == 3:
            q = polar(d + 2, 0.285, 0.03)
            voxel((round(q.x / v) * v, round(q.y / v) * v, 0.03), v, vine2)
        if i % 9 == 0:
            q = polar(d, 0.29, 0.04); c = flowers[(i // 9) % 4]
            fl = empty('fl', (round(q.x / v) * v, round(q.y / v) * v, 0.04))
            for dx, dy in ((v, 0), (-v, 0), (0, v), (0, -v)):
                voxel((dx, dy, 0), v, mat('fv' + c, c, 0.5), parent=fl)
            voxel((0, 0, 0.002), v, mat('fvc', '#fff2b0', 0.5), parent=fl)
            wobble(fl, amp_rot=(0, 0, 0.15), phase=i / 70)
    # abelha voxel cochilando embaixo à esquerda
    bee = empty('bee', tuple(polar(220, 0.32, 0.06))); bee.scale = (1.6,) * 3
    yel, blk = mat('vy', '#ffd23f', 0.5), mat('vk', '#2b2118', 0.5)
    for x in range(-2, 3):
        for y in range(-1, 2):
            voxel((x * v, y * v, 0), v, blk if x in (-1, 1) else yel, parent=bee)
    for x in (2, 3):
        voxel((x * v, 0, 0), v, yel, parent=bee)
    voxel((3 * v, v * 0.2, v * 0.6), v * 0.5, blk, parent=bee)
    wings = []
    for k, x in enumerate((-v, v * 0.5)):
        w = empty('w', (x, 1.5 * v, 0.004), parent=bee)
        for dy in (0, 1):
            voxel((0, dy * v, 0), v, mat('vw', '#dff4ff', 0.2, alpha=0.7), parent=w)
        wings.append(w)
    # Zzz subindo
    zm = mat('zz', '#e8f0ff', 0.5, emit=0.5)
    for i in range(3):
        z = empty('z', tuple(polar(236 + i * 7, 0.37 + i * 0.03, 0.08))); z.scale = (1.5,) * 3
        sz = 0.6 + 0.25 * i
        for (x, y) in ((0, 2), (1, 2), (2, 2), (1, 1), (0, 0), (1, 0), (2, 0)):
            voxel(((x - 1) * v * 0.7 * sz, (y - 1) * v * 0.7 * sz, 0), v * 0.7 * sz, zm, parent=z)
        rise_loop(z, 0.06, phase=i / 3, sway=0.01)
    bb = bee.location.copy()
    def fn(t, f):
        key(bee, f, loc=bb + Vector((0, 0.004 * math.sin(t * math.tau), 0)), rot=(0, 0, 0.06 * math.sin(t * math.tau)))
        for k, w in enumerate(wings):
            key(w, f, rot=(0.4 * math.sin(t * math.tau * 3 + k), 0, 0))
    anim(fn)

# ----------------------------------------------------------------------------- patinha de chapéu
@frame('duckling-hat')
def duckling_hat():
    lil = mat('lilac', '#8b5cf6', 0.4, sss=0.1, coat=0.5)
    tube([tuple(polar(d, 0.262, 0.02)) for d in range(25, -205, -20)], 0.014, lil, taper=None, name='arc')
    for d in range(15, -200, -30):
        ball(tuple(polar(d, 0.262, 0.035)), 0.005, emit('pearl', '#f3e8ff', 1.2), line=False)
    root = empty('duck', tuple(polar(40, 0.325, 0.07))); root.scale = (1.25,) * 3
    white = mat('duckw', '#fffdf6', 0.6, sss=0.2)
    body = blob([((0, 0, 0), 0.055, (1.25, 0.95, 0.9)), ((0.02, 0.06, 0.0), 0.042)], white, name='duckb', parent=root)
    ball((-0.05, 0.015, 0.0), 0.018, white, scale=(1.4, 0.8, 0.8), rot=(0, 0, 0.6), parent=root)
    cone((0.062, 0.055, 0.02), 0.012, 0.004, 0.024, mat('dbeak', '#ffa53a', 0.4), rot=(0, math.pi / 2, 0), parent=root)
    eye((0.035, 0.07, 0.035), 0.008, parent=root); blush((0.045, 0.05, 0.035), 0.008, parent=root)
    for sx in (-1, 1):
        ball((sx * 0.02, -0.055, 0.02), 0.012, mat('dfeet', '#ffa53a', 0.5), scale=(1.4, 0.6, 0.6), parent=root)
    wing = ball((-0.01, 0.0, 0.04), 0.03, white, scale=(1.2, 0.8, 0.5), rot=(0, 0, 0.3), parent=root)
    beret = empty('beret', (0.015, 0.1, 0.0), (0, 0, -0.2), parent=root)
    ball((0, 0, 0), 0.042, mat('beret', '#c4a7ff', 0.8), scale=(1.0, 0.5, 0.9), parent=beret)
    cyl((0, 0.016, 0), 0.004, 0.01, mat('beret', '#c4a7ff'), rot=(math.pi / 2, 0, 0), parent=beret)
    bow = empty('bow', (0.022, -0.004, 0.035), parent=beret)
    rose = mat('ribbon', '#ff6fa3', 0.35, sss=0.2, coat=0.3)
    for sx in (-1, 1):
        slab([(0, 0), (sx * 0.02, 0.012), (sx * 0.022, -0.012)], 0.008, rose, parent=bow, bevel=0.5)
    ball((0, 0, 0.003), 0.006, rose, parent=bow)
    rb = root.location.copy()
    def fn(t, f):
        w = math.sin(t * math.tau * 2)
        key(root, f, loc=rb + Vector((0, 0.004 * abs(w), 0)), rot=(0, 0, 0.1 * w))
        key(wing, f, rot=(0, 0, 0.3 + 0.25 * max(0, math.sin(t * math.tau * 4))))
        key(beret, f, rot=(0, 0, -0.2 - 0.06 * w))
    anim(fn)

# ----------------------------------------------------------------------------- depresso
@frame('depresso')
def depresso():
    gray = mat('dep', '#7d8fa8', 0.5, sss=0.15)
    root = empty('dep', tuple(polar(222, 0.31, 0.06))); root.scale = (1.75,) * 3
    body = blob([((0, 0, 0), 0.07, (1.25, 0.9, 0.85)), ((0.0, -0.03, 0.0), 0.06, (1.4, 0.6, 0.85))], gray, name='depb', parent=root)
    # moicano rosa
    for k in range(5):
        cone((-0.03 + k * 0.015, 0.06 + 0.008 * math.sin(k), -0.005), 0.01, 0.0, 0.035 + 0.01 * (k % 2), mat('mohawk', '#e83e8c', 0.5),
             rot=(-math.pi / 2, 0, (k - 2) * -0.25), parent=root)
    for sx in (-1, 1):
        e = ball((sx * 0.025 + 0.01, 0.012, 0.055), 0.01, mat('eyeink', '#2b1a17', 0.2), scale=(1.2, 0.5, 0.5), parent=root, line=False)
        tube([(sx * 0.025 - 0.005, 0.024, 0.058), (sx * 0.025 + 0.022, 0.02 + sx * 0.003, 0.058)], 0.002, mat('ink', '#2b1a17'), line=False, parent=root)
    tube([(0.0, -0.012, 0.062), (0.012, -0.008, 0.063), (0.024, -0.012, 0.062)], 0.0022, mat('ink', '#2b1a17'), line=False, parent=root)
    tear = ball((0.045, 0.0, 0.055), 0.005, mat('tear', '#7cc8ff', 0.05, alpha=0.8, coat=1.0), scale=(1, 1.4, 1), parent=root, line=False)
    # picareta apoiada
    pick = empty('pick', (0.09, 0.02, 0.02), (0, 0, -0.4), parent=root)
    cyl((0, 0.0, 0), 0.0045, 0.12, mat('wood', '#b07a45', 0.6), rot=(math.pi / 2, 0, 0), parent=pick)
    tube([(-0.035, 0.052, 0), (0, 0.068, 0), (0.035, 0.052, 0)], 0.006, mat('steel', '#c9d1db', 0.25, metal=0.9), taper=[0.4, 1, 0.4], parent=pick)
    # suspiro (nuvenzinha) saindo
    sigh = empty('sigh', (-0.06, 0.03, 0.07), parent=root)
    for k in range(3):
        ball((-k * 0.014, k * 0.006, 0), 0.009 + 0.002 * k, mat('sighm', '#e6ecf5', 0.8, alpha=0.7), parent=sigh, line=False)
    def fn(t, f):
        br = math.sin(t * math.tau)
        key(body, f, scale=(1 + 0.03 * br, 1 - 0.05 * br, 1))
        u = t
        key(sigh, f, loc=(-0.06 - 0.04 * u, 0.03 + 0.02 * u, 0.07), scale=max(0.0001, math.sin(math.pi * u)))
        key(tear, f, loc=(0.045, -0.02 * ((t * 2) % 1), 0.055), scale=(1, 1.4, 1))
    anim(fn)
