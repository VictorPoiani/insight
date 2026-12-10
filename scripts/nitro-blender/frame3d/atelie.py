"""Ateliê: peças de acessório, objetos e mãos ao redor da foto."""
import math
import bpy
from mathutils import Vector
from kit import *
from registry import frame

TAU = math.tau

def arc_pts(d0, d1, r, z=0.0, step=6):
    n = max(2, int(abs(d1 - d0) / step))
    return [tuple(polar(d0 + (d1 - d0) * k / n, r, z)) for k in range(n + 1)]

def ring_band(r, w, m, z=0.0, line=True, name='band'):
    """aro em volta da foto (torus achatado)"""
    return torus((0, 0, z), r, w, m, seg=128, mseg=16, line=line, name=name, scale=(1, 1, 0.55))

def hand(loc, rot, skin, sleeve=None, fist=True, parent=None, scale=1.0):
    """mão estilizada: punho fechado (fist) ou com indicador e polegar livres"""
    root = empty('hand', loc, (0, 0, rot), parent=parent); root.scale = (scale,) * 3
    sk = mat('skin' + skin, skin, 0.55, sss=0.35)
    if fist:
        # punho visto de frente: uma massa só (metaballs) com os nós dos dedos e o polegar fundidos
        els = [((0, -0.005, 0), 0.04, (1.1, 1.0, 0.85)), ((0, -0.035, 0), 0.03, (0.9, 1.0, 0.75))]
        els += [((-0.027 + k * 0.018, 0.022 - abs(k - 1.5) * 0.003, 0.012), 0.016, (0.75, 0.75, 1.0)) for k in range(4)]
        els += [((0.004, -0.004, 0.03), 0.014, (1.9, 0.75, 0.7))]
        blob(els, sk, parent=root, name='fist', threshold=0.55)
    else:
        blob([((0, 0, 0), 0.04, (1.05, 1.0, 0.8)), ((0, -0.03, 0), 0.03, (0.9, 1.0, 0.75))], sk, parent=root, name='palm')
    if sleeve:
        cyl((0, -0.07, 0), 0.035, 0.05, mat('sleeve' + sleeve, sleeve, 0.7), rot=(math.pi / 2, 0, 0), parent=root)
    return root, sk

# ----------------------------------------------------------------------------- mana preta
@frame('mana-preta')
def mana_preta():
    iron = mat('iron', '#3a3a44', 0.35, metal=0.9); edge = mat('ironhi', '#7a7a88', 0.3, metal=0.9)
    ring_band(0.268, 0.02, iron, name='gothring')
    for k in range(24):
        d = k * 15
        ball(tuple(polar(d, 0.268, 0.012)), 0.006, edge, line=False)            # rebites
    # garras de osso nas bordas de cima
    bone = mat('bone', '#d9ccb2', 0.5, sss=0.2)
    claws = []
    for sx in (-1, 1):
        g = empty('claw', tuple(polar(sx * 28, 0.275, 0.03)), (0, 0, -sx * 0.4))
        for k in range(4):
            a = (k - 1.5) * 0.35
            pts = [(0, 0, 0), (math.sin(a) * 0.03, 0.03, 0.01), (math.sin(a) * 0.05 + sx * 0.012, 0.055, 0.0), (math.sin(a) * 0.05 + sx * 0.03, 0.06, -0.01)]
            tube(pts, 0.008, bone, taper=[1, 0.9, 0.6, 0.15], parent=g)
        ball((0, -0.005, 0), 0.025, bone, scale=(1.3, 0.8, 0.8), parent=g)
        claws.append(g)
    # brasão com crânio embaixo
    crest = empty('crest', tuple(polar(180, 0.275, 0.05)))
    slab([(0, -0.055), (0.045, -0.02), (0.045, 0.04), (0, 0.05), (-0.045, 0.04), (-0.045, -0.02)], 0.014, mat('crest', '#5b2a86', 0.35, metal=0.4, coat=0.6), parent=crest, bevel=0.4)
    sk = empty('skull', (0, 0.004, 0.012), parent=crest)
    blob([((0, 0.008, 0), 0.022, (1.0, 0.95, 0.8)), ((0, -0.014, 0), 0.014, (0.8, 0.8, 0.7))], bone, parent=sk, name='skullb')
    for sx in (-1, 1):
        ball((sx * 0.009, 0.004, 0.016), 0.006, mat('socket', '#1a1020', 0.8), line=False, parent=sk)
    glow = []
    for sx in (-1, 1):
        glow.append(ball((sx * 0.009, 0.004, 0.019), 0.0025, emit('skullglow', '#c084fc', 6.0), line=False, parent=sk))
    for sx in (-1, 1):
        cone((sx * 0.055, 0.0, 0.0), 0.01, 0.0, 0.03, edge, rot=(0, 0, -sx * math.pi / 2), parent=crest)
    def fn(t, f):
        g = 0.6 + 0.4 * math.sin(t * TAU * 2)
        for o in glow: key(o, f, scale=g)
        for i, c in enumerate(claws):
            key(c, f, rot=(0, 0, c.rotation_euler.z if f == 0 else base[i] + 0.04 * math.sin((t + i * 0.5) * TAU)))
    base = [c.rotation_euler.z for c in claws]
    anim(fn)

# ----------------------------------------------------------------------------- gargantilha de ametista
@frame('amethyst-choker')
def amethyst_choker():
    lace = mat('lace', '#2a2233', 0.6); silver = mat('silver', '#d9dde6', 0.2, metal=1.0)
    pts = arc_pts(112, 248, 0.262, 0.03, 4)
    tube(pts, 0.012, lace, name='choker')
    for k, p in enumerate(arc_pts(116, 244, 0.276, 0.034, 8)):
        ball(p, 0.0055, mat('pearl', '#f4effa', 0.2, coat=1.0, sss=0.3), line=False)
    for k, p in enumerate(arc_pts(118, 242, 0.249, 0.03, 10)):
        ball(p, 0.004, silver, line=False)
    gem = empty('gem', tuple(polar(180, 0.28, 0.06)))
    bpy_gem = cone((0, -0.004, 0), 0.026, 0.0, 0.03, mat('amethyst', '#9b4dff', 0.02, trans=0.6, coat=1.0, emit=0.4), rot=(math.pi / 2, 0, 0), verts=8, parent=gem)
    cone((0, 0.008, 0), 0.026, 0.016, 0.01, mat('amethyst', '#9b4dff'), rot=(-math.pi / 2, 0, 0), verts=8, parent=gem)
    torus((0, 0.0, -0.004), 0.029, 0.004, silver, parent=gem, line=False)
    for sx in (-1, 1):
        for k in range(2):
            d = ball(tuple(polar(180 + sx * (14 + 12 * k), 0.292, 0.045)), 0.008, mat('amethyst', '#9b4dff'), scale=(0.8, 1.2, 0.8), line=False)
            wobble(d, amp_loc=(0.002, 0, 0), phase=k * 0.3)
    sp = ball((0.012, 0.012, 0.03), 0.004, emit('spark', '#ffffff', 8.0), line=False, parent=gem)
    def fn(t, f):
        key(gem, f, rot=(0, 0.25 * math.sin(t * TAU), 0))
        key(sp, f, scale=max(0.0001, math.sin(t * TAU * 2) ** 8 * 1.6))
    anim(fn)

# ----------------------------------------------------------------------------- morceguinha
@frame('batgirl')
def batgirl():
    hair = mat('hair', '#3b2a8a', 0.45, sss=0.1, coat=0.3); hair2 = mat('hair2', '#5b45c8', 0.45, coat=0.3)
    # franja e mechas em camadas, por trás e ao lado da foto
    locks = []
    for i, (d, L, z) in enumerate([(-60, 0.2, -0.02), (-38, 0.16, 0.0), (-15, 0.12, 0.02), (15, 0.12, 0.02), (38, 0.16, 0.0), (60, 0.2, -0.02)]):
        p0 = polar(d * 0.55, 0.27, z)
        pts = [tuple(p0), tuple(polar(d * 0.85, 0.27, z)), tuple(polar(d, 0.262 - (0.02 if abs(d) < 30 else 0), z)), tuple(polar(d * 1.1 + (8 if d > 0 else -8), 0.255 - L * 0.3, z))]
        lk = tube(pts, 0.03, hair if i % 2 else hair2, taper=[1.0, 0.9, 0.6, 0.15], name='lock')
        locks.append(lk)
    for sx in (-1, 1):
        lk = tube([tuple(polar(sx * 70, 0.27, -0.03)), tuple(polar(sx * 100, 0.275, -0.03)), tuple(polar(sx * 135, 0.27, -0.03)), tuple(polar(sx * 155, 0.26, -0.02))],
                  0.03, hair, taper=[1, 1, 0.7, 0.2], name='side')
        locks.append(lk)
    ears = []
    for sx in (-1, 1):
        e = empty('batear', tuple(polar(sx * 30, 0.29, -0.01)), (0, 0, -sx * 0.3))
        slab([(-0.04, 0), (-0.03, 0.05), (0.0, 0.1), (0.02, 0.05), (0.045, 0.06), (0.04, 0)], 0.012, mat('batwing', '#2b2140', 0.5), parent=e, bevel=0.4)
        slab([(-0.025, 0.01), (-0.018, 0.045), (0.0, 0.075), (0.012, 0.04), (0.028, 0.045), (0.026, 0.01)], 0.004, mat('batin', '#ff9ec7', 0.6), loc=(0, 0, 0.008), parent=e, line=False)
        ears.append(e)
    # coleira com lua
    tube(arc_pts(140, 220, 0.262, 0.03, 5), 0.008, mat('collar', '#111018', 0.4), name='collar')
    moon = empty('moon', tuple(polar(180, 0.285, 0.05)))
    blob([((0, 0, 0), 0.016), ((0.009, 0.005, 0.0), 0.015, None, True)], mat('moonsil', '#e8e8f4', 0.2, metal=0.9), parent=moon, name='moonb')
    wobble(moon, amp_rot=(0, 0, 0.25))
    eb = [e.rotation_euler.z for e in ears]
    def fn(t, f):
        tw = max(0.0, math.sin(t * TAU * 2)) ** 10
        for i, e in enumerate(ears):
            key(e, f, rot=(0, 0, eb[i] + (0.15 * tw if i == 1 else 0.03 * math.sin(t * TAU))))
        for i, l in enumerate(locks):
            key(l, f, rot=(0, 0, 0.012 * math.sin((t + i * 0.13) * TAU)))
    anim(fn)

# ----------------------------------------------------------------------------- querendo briga
@frame('angry-fists')
def angry_fists():
    fists = []
    for sx in (-1, 1):
        h, sk = hand(tuple(polar(180 + sx * 14, 0.275, 0.07)), sx * 0.2, '#c98b5e', sleeve='#2f6fde', scale=1.6)
        fists.append(h)
    # traços de impacto
    yel = emit('impact', '#ffd23f', 2.2)
    marks = []
    for i, d in enumerate((-58, -46, -34, 38, 50)):
        p = polar(d, 0.32, 0.05)
        m_ = box(tuple(p), (0.008, 0.035, 0.006), yel, rot=(0, 0, math.radians(-d)), bevel=0.4, line=False)
        marks.append((m_, p, d))
    # veia saltando (cruz vermelha)
    vein = empty('vein', tuple(polar(32, 0.32, 0.06)))
    red = mat('vein', '#e53935', 0.4, coat=0.5)
    for a in range(4):
        tube([(0, 0, 0), (math.cos(a * math.pi / 2 + 0.3) * 0.02, math.sin(a * math.pi / 2 + 0.3) * 0.02, 0), (math.cos(a * math.pi / 2 + 0.7) * 0.03, math.sin(a * math.pi / 2 + 0.7) * 0.032, 0)],
             0.0055, red, taper=[1, 0.9, 0.5], parent=vein)
    fb = [h.location.copy() for h in fists]
    def fn(t, f):
        for i, h in enumerate(fists):
            sh = 0.004 * math.sin(f * 2.7 + i * 1.3)
            key(h, f, loc=fb[i] + Vector((sh, 0.003 * math.sin(f * 3.1 + i), 0)))
        p = 1 + 0.25 * max(0, math.sin(t * TAU * 3))
        key(vein, f, scale=p)
        for i, (m_, p0, d) in enumerate(marks):
            u = (t * 2 + i * 0.2) % 1
            key(m_, f, loc=p0 + polar(d, 0.02 * u) - Vector((0, 0, 0)), scale=(1, max(0.0001, 1 - u), 1))
    anim(fn)

# ----------------------------------------------------------------------------- lutador de arcade
@frame('arcade-fighter')
def arcade_fighter():
    blond = mat('blond', '#f5c542', 0.4, sss=0.1, coat=0.4)
    spikes = []
    for i in range(9):
        d = -64 + i * 16
        ball(tuple(polar(d, 0.262, -0.015)), 0.05, blond, scale=(1.2, 0.9, 0.7), line=(i % 2 == 0))
    for i in range(9):
        d = -64 + i * 16
        base = polar(d, 0.255, -0.01 + 0.03 * math.cos(math.radians(d)))
        tip = polar(d * 1.15, 0.36 + 0.03 * math.cos(i * 1.7), 0.0)
        sp = tube([tuple(base), tuple(base.lerp(tip, 0.5) + Vector((0, 0.01, 0.02))), tuple(tip)], 0.034, blond, taper=[1.0, 0.7, 0.05], name='spike')
        spikes.append(sp)
    gloves = []
    for sx in (-1, 1):
        g = empty('glove', tuple(polar(180 + sx * 48, 0.315, 0.07)), (0, 0, sx * 0.5)); g.scale = (1.55,) * 3
        leather = mat('glove', '#d62828', 0.3, coat=0.8)
        blob([((0, 0.006, 0), 0.062, (1.0, 1.15, 0.9)), ((sx * 0.038, -0.006, 0.012), 0.03, (0.9, 1.3, 0.9))], leather, parent=g, name='gl')
        ball((-sx * 0.012, 0.02, 0.034), 0.014, mat('glovesh', '#ff8a80', 0.2), scale=(1, 1.4, 0.4), parent=g, line=False)
        cyl((0, -0.036, 0), 0.03, 0.026, mat('cuff', '#f4efe6', 0.7), rot=(math.pi / 2, 0, 0), parent=g)
        tube([(-0.02, -0.022, 0.034), (0, -0.018, 0.04), (0.02, -0.022, 0.034)], 0.003, mat('lace', '#2a2233'), line=False, parent=g)
        gloves.append(g)
    gb = [g.location.copy() for g in gloves]
    def fn(t, f):
        for i, g in enumerate(gloves):
            ph = t * TAU * 2 + i * math.pi
            key(g, f, loc=gb[i] + Vector((0, 0.008 * math.sin(ph), 0.004 * math.cos(ph))))
        for i, s_ in enumerate(spikes):
            key(s_, f, rot=(0, 0, 0.01 * math.sin(t * TAU + i)))
    anim(fn)

# ----------------------------------------------------------------------------- harmonia floral
@frame('floral-harmony')
def floral_harmony():
    stem = mat('stem', '#5c9e3a', 0.6)
    tube(arc_pts(-80, 80, 0.27, 0.02, 4), 0.004, stem, name='vine')
    tube(arc_pts(-70, 70, 0.258, 0.01, 5), 0.003, stem, name='vine2', line=False)
    for sx in (-1, 1):
        tube(arc_pts(sx * 80, sx * 140, 0.268, 0.01, 6), 0.0035, stem, name='vinedown')
    for i in range(26):
        d = -135 + i * 10.5
        leaf(tuple(polar(d, 0.27, 0.025)), 0.03, mat('fleaf', '#6db34a', 0.6), ang=math.radians(-d) + (0.5 if i % 2 else -0.5 + math.pi), W=0.25)
    fl = []
    for i, d in enumerate((-60, -48, -36, -24, 24, 36, 48, 60, -8, 8)):
        c = '#ffd23f' if d < 0 else '#a26bff'
        df = daisy(tuple(polar(d, 0.28 + 0.008 * (i % 2), 0.05)), 0.02 + 0.004 * (i % 3), petal=c, center='#fff2b0' if c == '#a26bff' else '#ff9f1c', n=6, rot=i)
        fl.append(df); wobble(df, amp_rot=(0, 0, 0.2), amp_loc=(0.003, 0, 0), phase=i * 0.11)

# ----------------------------------------------------------------------------- cartão amarelo
@frame('yellow-card')
def yellow_card():
    root = empty('ref', tuple(polar(248, 0.3, 0.08)), (0, 0, 0.12)); root.scale = (1.6,) * 3
    h, sk = hand((0, -0.03, 0), 0.0, '#f0c9a0', sleeve='#151515', fist=True)
    h.parent = root

    card = empty('card', (0.0, 0.06, 0.02), (0, 0, 0.12), parent=root)
    box((0, 0.04, 0), (0.06, 0.085, 0.004), mat('ycard', '#ffd21f', 0.25, coat=0.6), bevel=0.15, parent=card)
    ball((0.012, 0.0, 0.03), 0.011, sk, scale=(0.8, 1.4, 0.8), rot=(0, 0, 0.4), parent=h)     # polegar segurando
    # brilho de "flagrante"
    flash = []
    for k in range(6):
        a = k / 6 * TAU
        r = box((math.cos(a) * 0.08, 0.08 + math.sin(a) * 0.08, -0.01), (0.006, 0.03, 0.003), emit('yflash', '#fff3a0', 2.0), rot=(0, 0, a - math.pi / 2), bevel=0.3, line=False, parent=root)
        flash.append(r)
    rb = root.location.copy()
    def fn(t, f):
        up = 0.5 - 0.5 * math.cos(t * TAU)
        key(root, f, loc=rb + Vector((0, 0.01 * up, 0)))
        key(card, f, rot=(0, 0.25 * math.sin(t * TAU), 0.12))
        for r in flash:
            key(r, f, scale=(1, 0.0001 + up ** 3, 1))
    anim(fn)

# ----------------------------------------------------------------------------- coração coreano (finger heart)
@frame('finger-heart')
def finger_heart():
    root = empty('fh', tuple(polar(225, 0.29, 0.08)), (0, 0, -0.5)); root.scale = (1.35,) * 3
    sk = mat('skin#c98b5e', '#c98b5e', 0.55, sss=0.35)
    blob([((0, 0, 0), 0.038, (1.0, 1.1, 0.8)), ((0, -0.035, 0), 0.03, (0.95, 1.0, 0.75))], sk, parent=root, name='palm')
    for k in range(3):
        ball((-0.012 - k * 0.012, 0.025 - k * 0.006, 0.022), 0.011, sk, scale=(0.9, 1.0, 1.0), parent=root)
    tube([(0.012, 0.02, 0.02), (0.02, 0.05, 0.02), (0.016, 0.07, 0.022)], 0.0095, sk, taper=[1, 0.95, 0.8], parent=root)   # indicador
    tube([(0.03, 0.0, 0.03), (0.032, 0.035, 0.034), (0.02, 0.064, 0.036)], 0.0095, sk, taper=[1, 0.95, 0.8], parent=root)  # polegar cruzado
    cyl((0, -0.07, 0), 0.032, 0.04, mat('sleevep', '#ffd1e3', 0.8), rot=(math.pi / 2, 0, 0), parent=root)
    hm = mat('kheart', '#ff3b6b', 0.3, sss=0.3, coat=0.7)
    big = heart((0.03, 0.105, 0.03), 0.022, hm, parent=root)
    for i in range(5):
        h_ = heart(tuple(polar(222 + i * 14, 0.34 + 0.02 * (i % 2), 0.06)), 0.012 + 0.003 * (i % 3), mat('kheart2', '#ff8fb1', 0.3, sss=0.3))
        rise_loop(h_, 0.12, phase=i / 5, sway=0.012)
    def fn(t, f):
        p = 1 + 0.18 * max(0, math.sin(t * TAU * 2)) ** 2
        key(big, f, scale=p)
    anim(fn)

# ----------------------------------------------------------------------------- vitral gótico
@frame('stained-glass')
def stained_glass():
    lead = mat('lead', '#2b2b33', 0.4, metal=0.7)
    cols = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#00acc1']
    torus((0, 0, 0.01), 0.252, 0.007, lead, seg=128, line=False, scale=(1, 1, 0.6))
    torus((0, 0, 0.01), 0.318, 0.007, lead, seg=128, line=False, scale=(1, 1, 0.6))
    panes = []
    n = 28
    for k in range(n):
        d0, d1 = k * 360 / n + 0.8, (k + 1) * 360 / n - 0.8
        pts = [tuple(polar(d0 + (d1 - d0) * j / 4, 0.257)[:2]) for j in range(5)] + [tuple(polar(d1 - (d1 - d0) * j / 4, 0.313)[:2]) for j in range(5)]
        c = cols[k % len(cols)]
        pm = mat('glass' + c, c, 0.15, trans=0.0, alpha=0.85, emit=1.2, coat=1.0)
        p = slab(pts, 0.006, pm, loc=(0, 0, 0.012), bevel=0.2, line=False)
        panes.append((p, pm))
        box(tuple(polar(d0 - 0.8, 0.285, 0.014)), (0.005, 0.06, 0.008), lead, rot=(0, 0, math.radians(-(d0 - 0.8))), bevel=0.2, line=False)
    # rosácea no topo
    rose = empty('rosette', tuple(polar(0, 0.285, 0.03)))
    for k in range(8):
        slab(leaf_pts(0.025, 0.45), 0.005, mat('glass' + cols[k % 7], cols[k % 7], 0.15, alpha=0.85, emit=1.2), rot=(0, 0, k * TAU / 8), parent=rose, line=False)
    torus((0, 0, 0.004), 0.026, 0.003, lead, parent=rose, line=False)
    ball((0, 0, 0.004), 0.008, mat('glass#fdd835', '#fdd835'), parent=rose, line=False)
    spin(rose, 'Z', 0.25)
    # faixa de luz que percorre o vitral
    def fn(t, f):
        for i, c in enumerate(cols):
            m = bpy.data.materials.get('glass' + c)
            if m:
                s = m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
                s.default_value = 0.8 + 1.4 * max(0.0, math.sin((t - i / len(cols)) * TAU)) ** 3
                s.keyframe_insert('default_value', frame=f)
    anim(fn)


# ----------------------------------------------------------------------------- polaroid
@frame('polaroid')
def polaroid():
    root = empty('pola', (0, -0.02, -0.03), (0, 0, -0.06))
    w, h, b = 0.66, 0.74, 0.07
    paper = mat('polapaper', '#fbfaf6', 0.85, sss=0.1)
    outer = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    slab(outer, 0.008, paper, parent=root, bevel=0.2)
    # fita adesiva rosa no topo
    tape = box((0.0, h / 2 - 0.01, 0.01), (0.12, 0.035, 0.002), mat('tape', '#ff9ec7', 0.7, alpha=0.8), rot=(0, 0, 0.12), bevel=0.0, parent=root, line=False)
    # rabiscos (coração, estrela, seta) em relevo de caneta
    ink_r, ink_b, ink_y = mat('inkr', '#e5383b', 0.5), mat('inkb', '#2a59c9', 0.5), mat('inky', '#f2b705', 0.5)
    hp = [(x, y) for x, y in heart_pts(0.03, 30)]
    tube([(0.27 + x, 0.25 + y, 0.01) for x, y in hp] + [(0.27 + hp[0][0], 0.25 + hp[0][1], 0.01)], 0.0025, ink_r, parent=root, line=False, res=4)
    sp = star_pts(0.028, 0.012)
    tube([(-0.27 + x, 0.12 + y, 0.01) for x, y in sp + [sp[0]]], 0.0022, ink_y, parent=root, line=False, res=2)
    tube([(-0.25, -0.18, 0.01), (-0.2, -0.2, 0.01), (-0.16, -0.17, 0.01)], 0.0022, ink_b, parent=root, line=False)
    tube([(-0.175, -0.165, 0.01), (-0.16, -0.17, 0.01), (-0.17, -0.185, 0.01)], 0.0022, ink_b, parent=root, line=False)
    # "melhor dia ♥" escrito na margem de baixo
    from bpy import data as D
    cu = D.curves.new('txt', 'FONT'); cu.body = 'melhor dia ♥'; cu.size = 0.042; cu.extrude = 0.001; cu.align_x = 'CENTER'
    tx = D.objects.new('txt', cu); link(tx); tx.parent = root; tx.location = (0.06, -h / 2 + 0.03, 0.006); tx.rotation_euler = (0, 0, 0.04)
    tx.data.materials.append(mat('inkb', '#2a59c9'))
    rb = root.rotation_euler.copy()
    def fn(t, f):
        key(root, f, rot=(0.04 * math.sin(t * TAU), 0.05 * math.sin(t * TAU + 1), -0.06 + 0.015 * math.sin(t * TAU)))
    anim(fn)

# ----------------------------------------------------------------------------- origami
def crane(loc, size, color, rot=0.0):
    root = empty('crane', loc, (0, 0, rot)); root.scale = (size,) * 3
    m = mat('paper' + color, color, 0.75)
    slab([(-0.5, 0), (0, 0.12), (0.5, 0), (0, -0.12)], 0.02, m, parent=root, bevel=0.05)                     # corpo
    wings = []
    for sx in (-1, 1):
        w = empty('w', (0, 0.0, 0.01), parent=root)
        slab([(0, 0), (sx * 0.15, 0.55), (sx * 0.35, 0.6), (sx * 0.1, 0.0)], 0.015, m, parent=w, bevel=0.05)
        wings.append(w)
    slab([(0.4, 0), (0.62, 0.35), (0.7, 0.32), (0.48, -0.02)], 0.015, m, parent=root, bevel=0.05)           # pescoço
    slab([(0.62, 0.35), (0.78, 0.3), (0.68, 0.28)], 0.015, m, parent=root, bevel=0.05)
    slab([(-0.4, 0), (-0.62, 0.3), (-0.55, 0.0)], 0.015, m, parent=root, bevel=0.05)                         # rabo
    return root, wings

@frame('origami')
def origami():
    cr = []
    for i, (d, r, c, s) in enumerate([(-58, 0.33, '#e53935', 0.13), (8, 0.33, '#f2a531', 0.1), (52, 0.32, '#26a69a', 0.12)]):
        root, wings = crane(tuple(polar(d, r, 0.06)), s, c, rot=0.2 * (-1) ** i)
        cr.append((root, wings, root.location.copy()))
    # leque de tirinhas coloridas embaixo (como fieira de mil tsurus)
    pal = ['#e53935', '#fb8c00', '#fdd835', '#7cb342', '#26a69a', '#1e88e5', '#5e35b1', '#d81b60']
    strips = []
    for k in range(32):
        d = 125 + k * 110 / 31
        c = pal[k % len(pal)]
        s_ = box(tuple(polar(d, 0.282, 0.03)), (0.009, 0.04, 0.003), mat('paper' + c, c, 0.75), rot=(0.2, 0, math.radians(-d)), bevel=0.1)
        strips.append((s_, d))
    ball(tuple(polar(180, 0.282, 0.04)), 0.008, mat('knot', '#c62828', 0.5))
    def fn(t, f):
        for i, (root, wings, b) in enumerate(cr):
            ph = (t + i / 3) * TAU
            key(root, f, loc=b + Vector((0.006 * math.sin(ph), 0.01 * math.sin(ph * 2), 0)))
            for k, w in enumerate(wings):
                key(w, f, rot=((-1) ** k * 0.6 * math.sin(ph * 2), 0, 0))
        for k, (s_, d) in enumerate(strips):
            key(s_, f, rot=(0.2 + 0.25 * math.sin(t * TAU + k * 0.4), 0, math.radians(-d)))
    anim(fn)

# ----------------------------------------------------------------------------- mapa do tesouro
@frame('treasure-map')
def treasure_map():
    parch = mat('parch', '#dcbf86', 0.85, sss=0.1)
    # pergaminho enrolado em arco atrás da foto
    crescent(-128, 128, 0.25, 0.345, parch, z=-0.02, depth=0.006, taper=False, name='scroll', bevel=0.2)
    for sx in (-1, 1):
        d = sx * 130
        cyl(tuple(polar(d, 0.297, -0.01)), 0.014, 0.1, mat('roll', '#c9a86a', 0.8), rot=(math.pi / 2, 0, math.radians(-d)), parent=None)
    # trilha tracejada
    dash = mat('dash', '#8b2a1e', 0.6)
    for k in range(26):
        d = -100 + k * 8
        box(tuple(polar(d, 0.29, 0.03)), (0.004, 0.012, 0.003), dash, rot=(0, 0, math.radians(-d)), bevel=0.3, line=False)
    # X, rosa dos ventos e barquinho
    xm = mat('xred', '#d32f2f', 0.4)
    xx = empty('X', tuple(polar(118, 0.3, 0.05)))
    for a in (0.785, -0.785):
        box((0, 0, 0), (0.008, 0.045, 0.008), xm, rot=(0, 0, a), bevel=0.3, parent=xx)
    comp = empty('compass', tuple(polar(40, 0.3, 0.05)))
    cyl((0, 0, 0), 0.032, 0.008, mat('brass', '#c9a227', 0.3, metal=0.9), rot=(0, 0, 0), parent=comp)
    needle = empty('needle', (0, 0, 0.006), parent=comp)
    slab([(0, 0.028), (0.006, 0), (0, -0.028), (-0.006, 0)], 0.003, mat('needle', '#c62828', 0.4), parent=needle, line=False)
    boat = empty('boat', tuple(polar(-112, 0.3, 0.05)))
    slab([(-0.025, 0), (0.025, 0), (0.017, -0.012), (-0.017, -0.012)], 0.01, mat('hull', '#8d5a2b', 0.6), parent=boat)
    slab([(0, 0.002), (0, 0.04), (0.02, 0.006)], 0.003, mat('sail', '#fffaf0', 0.8), parent=boat)
    palm = empty('palm', tuple(polar(130, 0.33, 0.05)))
    tube([(0, 0, 0), (0.004, 0.02, 0), (0.0, 0.04, 0)], 0.004, mat('trunk', '#8d6e4a', 0.7), parent=palm)
    for k in range(5):
        leaf((0, 0.04, 0.002), 0.025, mat('palmleaf', '#43a047', 0.6), ang=0.3 + k * 0.6, W=0.3, parent=palm)
    def fn(t, f):
        key(needle, f, rot=(0, 0, 0.5 * math.sin(t * TAU * 2) * math.exp(-0.5 * (t % 0.5))))
        key(boat, f, rot=(0, 0, 0.18 * math.sin(t * TAU)))
        key(xx, f, scale=1 + 0.12 * math.sin(t * TAU * 2))
    anim(fn)

# ----------------------------------------------------------------------------- fita cassete
@frame('cassette')
def cassette():
    tapem = mat('tapebrown', '#5a3a26', 0.35, coat=0.4)
    torus((0, 0, -0.005), 0.268, 0.01, tapem, seg=128, line=False, scale=(1, 1, 0.4))
    torus((0, 0, -0.005), 0.28, 0.006, tapem, seg=128, line=False, scale=(1, 1, 0.4))
    cas = empty('cassette', tuple(polar(180, 0.29, 0.07))); cas.scale = (1.3,) * 3
    box((0, 0, 0), (0.12, 0.075, 0.016), mat('casbody', '#1d1d24', 0.35), bevel=0.1, parent=cas)
    box((0, 0.012, 0.009), (0.1, 0.03, 0.002), mat('caslabel', '#fdf3e6', 0.8), bevel=0.05, parent=cas, line=False)
    box((0, 0.019, 0.0105), (0.09, 0.006, 0.001), mat('stripe', '#ff5fa2', 0.6), bevel=0, parent=cas, line=False)
    box((0, -0.012, 0.009), (0.06, 0.02, 0.002), mat('window', '#3a3a48', 0.1, coat=1.0), bevel=0.2, parent=cas, line=False)
    reels = []
    for sx in (-1, 1):
        r = empty('reel', (sx * 0.02, -0.012, 0.011), parent=cas)
        cyl((0, 0, 0), 0.008, 0.002, mat('reel', '#f4f4f4', 0.5), parent=r, line=False)
        for k in range(6):
            box((math.cos(k * TAU / 6) * 0.005, math.sin(k * TAU / 6) * 0.005, 0.0015), (0.002, 0.002, 0.002), mat('casbody', '#1d1d24'), parent=r, bevel=0, line=False)
        reels.append(r)
    pencil = empty('pencil', tuple(polar(222, 0.31, 0.08)), (0, 0, 0.9))
    cyl((0, 0, 0), 0.006, 0.09, mat('pencil', '#f2b705', 0.5), rot=(0, math.pi / 2, 0), verts=6, parent=pencil)
    cone((0.053, 0, 0), 0.006, 0.0, 0.016, mat('wood', '#e8c79a', 0.7), rot=(0, math.pi / 2, 0), verts=6, parent=pencil)
    cyl((-0.05, 0, 0), 0.0062, 0.012, mat('eraser', '#ff8fb1', 0.7), rot=(0, math.pi / 2, 0), parent=pencil)
    notes = []
    nm = mat('note', '#ff6fa3', 0.4, emit=0.4)
    for i in range(3):
        n = empty('note', tuple(polar(62 + i * 12, 0.33, 0.06)))
        ball((0, 0, 0), 0.009, nm, scale=(1.2, 0.9, 0.6), rot=(0, 0, 0.4), parent=n)
        box((0.008, 0.02, 0), (0.0025, 0.04, 0.0025), nm, parent=n, bevel=0, line=False)
        if i % 2: box((0.016, 0.038, 0), (0.016, 0.004, 0.0025), nm, rot=(0, 0, -0.4), parent=n, bevel=0, line=False)
        rise_loop(n, 0.08, phase=i / 3, sway=0.01)
    def fn(t, f):
        for r in reels:
            key(r, f, rot=(0, 0, -t * TAU * 2))
        key(pencil, f, rot=(0, 0, 0.9 + 0.12 * math.sin(t * TAU)))
    anim(fn)

# ----------------------------------------------------------------------------- lírio-do-vale
@frame('lily')
def lily():
    leafm = mat('lilyleaf', '#3fa36b', 0.45, sss=0.2, coat=0.3)
    leaves = [crescent(195, 300, 0.255, 0.325, leafm, z=0.01, depth=0.006, name='lilyleaf'),
              crescent(222, 335, 0.262, 0.31, mat('lilyleaf2', '#57b97e', 0.45, sss=0.2, coat=0.3), z=0.02, depth=0.006, name='lilyleaf2')]
    for lf in leaves:
        wobble(lf, amp_rot=(0, 0, 0.015))
    stem = mat('lilystem', '#5cae6e', 0.5)
    stalk = arc_pts(205, 330, 0.31, 0.03, 5)
    tube(stalk, 0.004, stem, name='stalk')
    bells = []
    for k, d in enumerate(range(215, 330, 14)):
        p = polar(d, 0.31, 0.04)
        b = empty('bell', tuple(p))
        tube([(0, 0, 0), (0, -0.01, 0)], 0.002, stem, parent=b, line=False)
        bw = mat('bellw', '#fbfbf5', 0.4, sss=0.5)
        ball((0, -0.016, 0.01), 0.012, bw, scale=(1, 0.9, 1), parent=b)
        cone((0, -0.026, 0.01), 0.016, 0.008, 0.012, bw, rot=(math.pi / 2, 0, 0), parent=b)
        for k in range(5):
            cone((math.cos(k * 1.256) * 0.013, -0.033, 0.01 + math.sin(k * 1.256) * 0.013), 0.004, 0.0, 0.006, bw, rot=(math.pi / 2, 0, 0), parent=b, line=False)
        bells.append(b)
    # faixa perolada
    tube(arc_pts(150, 340, 0.256, 0.02, 6), 0.006, mat('pearlband', '#eef4ff', 0.15, coat=1.0, sss=0.3), name='pearl')
    shine = ball((0, 0, 0), 0.006, emit('pshine', '#ffffff', 6.0), line=False)
    def fn(t, f):
        for i, b in enumerate(bells):
            key(b, f, rot=(0, 0, 0.18 * math.sin((t + i * 0.12) * TAU)))
        d = 150 + 190 * t
        key(shine, f, loc=polar(d, 0.256, 0.03), scale=0.6 + 0.6 * math.sin(math.pi * t))
    anim(fn)
