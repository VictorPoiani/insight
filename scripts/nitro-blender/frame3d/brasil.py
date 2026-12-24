"""Brasil: chita, azulejo, arara-azul, ipê amarelo, fita do Bonfim, bandeirinhas."""
import math, random
import bpy
from mathutils import Vector
from kit import *
from registry import frame

TAU = math.tau

def flower3d(loc, r, petal, center, n=6, parent=None, rot=0.0, cup=0.35):
    """flor de chita em relevo: pétalas largas levemente em concha"""
    root = empty('flower', loc, (0, 0, rot), parent=parent)
    pm = mat('fp' + petal, petal, 0.55, sss=0.2)
    for i in range(n):
        a = i / n * TAU
        slab(leaf_pts(r, 0.62), r * 0.22, pm, loc=(0, 0, 0), rot=(math.sin(a) * cup, -math.cos(a) * cup, a), parent=root, bevel=0.4)
    ball((0, 0, r * 0.2), r * 0.3, mat('fc' + center, center, 0.6), scale=(1, 1, 0.6), parent=root)
    for k in range(6):
        a = k / 6 * TAU
        ball((math.cos(a) * r * 0.42, math.sin(a) * r * 0.42, r * 0.22), r * 0.07, mat('fdot', '#2b1a17', 0.6), line=False, parent=root)
    return root

# ----------------------------------------------------------------------------- chita
@frame('chita')
def chita():
    cloth = mat('chitared', '#d3202f', 0.75, sss=0.1)
    band = torus((0, 0, 0), 0.285, 0.034, cloth, seg=160, mseg=12, scale=(1, 1, 0.45), name='cloth')
    # dobras do tecido: ondulação animada
    tex = bpy.data.textures.new('fold', 'CLOUDS'); tex.noise_scale = 0.05
    drv = empty('folddrv')
    md = band.modifiers.new('fold', 'DISPLACE'); md.texture = tex; md.texture_coords = 'OBJECT'; md.texture_coords_object = drv; md.strength = 0.012
    band.modifiers.move(len(band.modifiers) - 1, 0)
    def dfn(t, f):
        key(drv, f, loc=(0.02 * math.cos(t * TAU), 0.02 * math.sin(t * TAU), 0))
    anim(dfn)
    # ramagens verdes e pontinhos
    rr = random.Random(3)
    for k in range(40):
        d = k * 9 + rr.uniform(-3, 3)
        leaf(tuple(polar(d, 0.285 + rr.uniform(-0.02, 0.02), 0.018)), 0.022, mat('chitaleaf', '#2f8f46', 0.6), ang=rr.uniform(0, TAU), W=0.35, line=False)
    for k in range(60):
        d = rr.uniform(0, 360)
        ball(tuple(polar(d, 0.285 + rr.uniform(-0.025, 0.025), 0.017)), 0.003, mat('chitadot', '#fff4d6', 0.6), line=False)
    flowers = []
    pal = [('#ffffff', '#ffcc00'), ('#ffcc00', '#d3202f'), ('#2f6fde', '#ffcc00'), ('#ff7aa8', '#ffffff')]
    for k in range(10):
        d = k * 36 + 10
        pc, cc = pal[k % 4]
        fl = flower3d(tuple(polar(d, 0.285, 0.03)), 0.028 + 0.006 * (k % 2), pc, cc, n=5 + (k % 2), rot=k)
        flowers.append(fl)
    def fn(t, f):
        for i, fl in enumerate(flowers):
            key(fl, f, rot=(0, 0, i + 0.12 * math.sin((t + i * 0.1) * TAU)))
    anim(fn)

# ----------------------------------------------------------------------------- azulejo português
@frame('azulejo')
def azulejo():
    glaze = mat('tile', '#f7f5ee', 0.12, coat=1.0, spec=0.6)
    blue = mat('cobalt', '#1f4fb5', 0.2, coat=0.8)
    n = 20
    for k in range(n):
        d = k * 360 / n
        tile = empty('tile', tuple(polar(d, 0.29, 0.01)), (0, 0, math.radians(-d) + 0.0))
        box((0, 0, 0), (0.082, 0.082, 0.008), glaze, bevel=0.12, parent=tile)
        # motivo: flor de 4 pétalas + cantos
        for a in range(4):
            slab(leaf_pts(0.022, 0.5), 0.0015, blue, loc=(0, 0, 0.0045), rot=(0, 0, a * math.pi / 2 + math.pi / 4), parent=tile, line=False, bevel=0.2)
            cx, cy = [(1, 1), (-1, 1), (-1, -1), (1, -1)][a]
            slab([(0, 0), (-cx * 0.014, 0), (0, -cy * 0.014)], 0.0015, blue, loc=(cx * 0.034, cy * 0.034, 0.0045), parent=tile, line=False, bevel=0.1)
        ball((0, 0, 0.005), 0.005, mat('tileYellow', '#f2c230', 0.3), scale=(1, 1, 0.3), parent=tile, line=False)
    torus((0, 0, 0.004), 0.252, 0.005, blue, seg=128, line=False, scale=(1, 1, 0.5))
    torus((0, 0, 0.004), 0.328, 0.005, blue, seg=128, line=False, scale=(1, 1, 0.5))
    # brilho que percorre o esmalte: luz pequena orbitando
    ld = bpy.data.lights.new('glint', 'POINT'); ld.energy = 0.6; ld.shadow_soft_size = 0.02; ld.color = (1, 1, 1)
    gl = bpy.data.objects.new('glint', ld); link(gl)
    def fn(t, f):
        key(gl, f, loc=polar(t * 360, 0.29, 0.12))
    anim(fn)

# ----------------------------------------------------------------------------- arara-azul
@frame('arara')
def arara():
    blue = mat('arara', '#1d4fd6', 0.4, sss=0.1, coat=0.4); blue2 = mat('arara2', '#2f6bff', 0.4, coat=0.4)
    yellow = mat('araray', '#ffcf25', 0.5); beak = mat('ararabeak', '#1c1c22', 0.3)
    root = empty('arara', tuple(polar(40, 0.315, 0.06)), (0, 0, -0.35)); root.scale = (1.5,) * 3
    # corpo gordinho, peito levemente mais claro
    body = blob([((0, 0, 0), 0.045, (0.95, 1.25, 0.85)), ((0.004, 0.05, 0.002), 0.036), ((0.0, -0.04, -0.004), 0.03, (0.8, 1.1, 0.7))], blue, name='ararab', parent=root)
    # cauda: penas longas em leque estreito
    tail = empty('tail', (-0.004, -0.06, -0.012), parent=root)
    for k, (dx, L) in enumerate(((-0.006, 0.1), (0.004, 0.12), (0.012, 0.095))):
        slab(leaf_pts(L, 0.2), 0.005, blue2 if k == 1 else blue, rot=(0, 0, -math.pi / 2 + dx * 6), loc=(dx, 0, -0.002 * k), parent=tail, bevel=0.4)
    wing = empty('wing', (-0.026, 0.03, 0.03), parent=root)
    for k, L in enumerate((0.085, 0.07, 0.055)):
        slab(leaf_pts(L, 0.32), 0.008, blue2 if k % 2 == 0 else blue, rot=(0, 0, -math.pi / 2 - 0.25 + k * 0.12), loc=(0.004 * k, 0, 0.003 * k), parent=wing, bevel=0.5)
    head = empty('ahead', (0.006, 0.062, 0.012), parent=root)
    ball((0.012, 0.004, 0.028), 0.012, yellow, scale=(1, 1, 0.45), parent=head, line=False)    # anel amarelo do olho
    eye((0.013, 0.006, 0.036), 0.0065, parent=head, look=(0.4, 0))
    ball((0.03, -0.016, 0.02), 0.011, yellow, scale=(1.3, 0.55, 0.6), parent=head, line=False)  # barbela amarela
    blob([((0.04, 0.0, 0.0), 0.022, (1.0, 1.1, 0.9)), ((0.05, -0.022, 0.0), 0.013), ((0.036, -0.02, 0.0), 0.01)], beak, parent=head, name='abeak')
    # galho
    tube([tuple(polar(12, 0.33, 0.03)), tuple(polar(36, 0.29, 0.04)), tuple(polar(66, 0.3, 0.03))], 0.009, mat('branch', '#6d4c35', 0.8), name='branch')
    # folhas de palmeira embaixo à esquerda
    frond = empty('frond', tuple(polar(228, 0.3, 0.05))); frond.scale = (1.8,) * 3
    tube([(0, 0, 0), (-0.04, 0.03, 0), (-0.09, 0.03, 0)], 0.003, mat('palmstem', '#2e7d32', 0.6), parent=frond, line=False)
    for k in range(9):
        u = k / 8
        for sx in (-1, 1):
            leaf((-0.09 * u, 0.03 * (1 - (2 * u - 1) ** 2) * 1.0, 0), 0.04 * (1 - 0.4 * u), mat('palm', '#22a55a', 0.55), ang=math.pi / 2 * sx + math.pi + 0.5 * sx, W=0.22, parent=frond)
    hb = head.rotation_euler.copy()
    def fn(t, f):
        tilt = 0.2 * math.sin(t * TAU) if (t % 0.5) < 0.35 else 0.2 * math.sin(t * TAU)
        key(head, f, rot=(0, 0, 0.15 * math.sin(t * TAU * 2)))
        key(wing, f, rot=(0, 0, 0.12 * max(0, math.sin(t * TAU * 3))))
        key(tail, f, rot=(0, 0, 0.04 * math.sin(t * TAU)))
        key(frond, f, rot=(0, 0, 0.06 * math.sin(t * TAU + 1)))
    anim(fn)

# ----------------------------------------------------------------------------- ipê amarelo
@frame('ipe')
def ipe():
    bark = mat('ipebark', '#5d4030', 0.85)
    tube([tuple(polar(d, 0.29 + 0.012 * math.sin(d * 0.1), -0.01)) for d in range(-105, 106, 15)], 0.012, bark, taper=[0.5] + [1] * 13 + [0.5], name='branch')
    for d0, d1 in ((-60, -40), (30, 55), (-10, 10)):
        tube([tuple(polar(d0, 0.29, -0.005)), tuple(polar((d0 + d1) / 2, 0.33, 0.0)), tuple(polar(d1, 0.35, 0.0))], 0.006, bark, taper=[1, 0.7, 0.3])
    yel = mat('ipey', '#ffcc1a', 0.5, sss=0.25); yel2 = mat('ipey2', '#ffdd55', 0.5, sss=0.25)
    clusters = []
    rr = random.Random(9)
    for k in range(13):
        d = -100 + k * 16.5 + rr.uniform(-4, 4)
        c = empty('cluster', tuple(polar(d, 0.305 + rr.uniform(0, 0.03), 0.02)))
        for j in range(7):
            a = rr.uniform(0, TAU); r = rr.uniform(0, 0.025)
            fl = empty('tr', (math.cos(a) * r, math.sin(a) * r, rr.uniform(0, 0.02)), (rr.uniform(-0.6, 0.6), rr.uniform(-0.6, 0.6), rr.uniform(0, TAU)), parent=c)
            cone((0, 0, 0), 0.011, 0.003, 0.018, yel if j % 2 else yel2, parent=fl, verts=10)          # flor em trombeta
            for p_ in range(5):
                ball((math.cos(p_ * 1.256) * 0.008, math.sin(p_ * 1.256) * 0.008, 0.008), 0.0055, yel2, scale=(1, 1, 0.4), parent=fl, line=False)
        clusters.append(c); wobble(c, amp_rot=(0, 0, 0.05), phase=k * 0.07)
    # pétalas caindo e tapete amarelo embaixo
    for k in range(10):
        p = polar(-80 + k * 17, 0.33, 0.06)
        pt = slab(leaf_pts(0.012, 0.6), 0.002, yel2, loc=tuple(p), line=False)
        b = pt.location.copy()
        def fn(t, f, pt=pt, b=b, k=k):
            u = (t + k / 10) % 1
            key(pt, f, loc=b + Vector((0.025 * math.sin(u * TAU * 2 + k), -0.16 * u, 0)), rot=(u * 5, 0, u * 6 + k), scale=math.sin(math.pi * u) ** 0.4 + 0.0001)
        anim(fn)
    for k in range(26):
        d = 150 + rr.uniform(0, 60)
        slab(leaf_pts(0.01, 0.6), 0.0015, yel if k % 2 else yel2, loc=tuple(polar(d, 0.27 + rr.uniform(0, 0.04), 0.02)), rot=(0, 0, rr.uniform(0, TAU)), line=False)

# ----------------------------------------------------------------------------- fita do Bonfim
@frame('bonfim')
def bonfim():
    cols = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#ffffff', '#ec407a']
    # fitas enroladas no aro: hélices coloridas em volta de um núcleo
    torus((0, 0, 0), 0.282, 0.013, mat('core', '#f6f1e6', 0.7), seg=160, line=False)
    wraps = []
    for i, c in enumerate(cols[:4]):
        pts = []
        for k in range(161):
            d = k * 360 / 160
            a = d * 0.25 * math.pi / 180 * 24 + i * math.pi / 2
            p = polar(d, 0.282 + 0.014 * math.cos(a), 0.014 * math.sin(a))
            pts.append(tuple(p))
        w = tube(pts, 0.0065, mat('fita' + c, c, 0.4, sss=0.1, coat=0.4), line=False, name='wrap', res=2)
        wraps.append(w)
    # nó no topo com pontas soltas esvoaçantes
    knot = ball(tuple(polar(0, 0.282, 0.02)), 0.02, mat('fita#e53935', '#e53935'), scale=(1.3, 1, 0.8))
    ends = []
    for k, c in enumerate(cols):
        a = math.radians(-60 + k * 17)
        base = polar(0, 0.29, 0.02)
        pts = [tuple(base), tuple(base + Vector((math.sin(a) * 0.03, 0.04, 0.005))), tuple(base + Vector((math.sin(a) * 0.06, 0.08, 0.0))), tuple(base + Vector((math.sin(a) * 0.085, 0.12, -0.005)))]
        e = flatband(pts, 0.014, mat('fita' + c, c, 0.4, sss=0.1, coat=0.4), thick=0.003, name='end', taper=[0.8, 1, 1, 0.9])
        ends.append(e)
    eb = [e.rotation_euler.z for e in ends]
    def fn(t, f):
        for i, e in enumerate(ends):
            key(e, f, rot=(0.15 * math.sin((t + i * 0.12) * TAU), 0, 0.12 * math.sin((t + i * 0.09) * TAU * 2)))
        for i, w in enumerate(wraps):
            key(w, f, rot=(0, 0, -t * TAU / 18))
    anim(fn)

# ----------------------------------------------------------------------------- bandeirinhas (Volpi)
@frame('volpi')
def volpi():
    pal = ['#c8553d', '#f2d0a4', '#5b8e7d', '#e3a587', '#3d5a80', '#f4e285', '#b56576', '#8ab17d']
    string = mat('string', '#5a4636', 0.8)
    flags = []
    for row, (r, n, z) in enumerate([(0.27, 26, 0.02), (0.315, 32, 0.0)]):
        torus((0, 0, z + 0.004), r, 0.0025, string, seg=160, line=False)
        for k in range(n):
            d = k * 360 / n + row * 5
            c = pal[(k + row * 3) % len(pal)]
            fl = empty('flag', tuple(polar(d, r, z)), (0, 0, math.radians(-d)))
            h = 0.045 if row else 0.04
            slab([(-0.017, 0), (0.017, 0), (0.017, -h * 0.65), (0, -h), (-0.017, -h * 0.65)] if (k % 3) else [(-0.017, 0), (0.017, 0), (0, -h)],
                 0.003, mat('flag' + c, c, 0.85, sss=0.1), parent=fl, bevel=0.2)
            flags.append((fl, d, row, k))
    def fn(t, f):
        for fl, d, row, k in flags:
            key(fl, f, rot=(0.35 * math.sin((t + k * 0.07 + row * 0.3) * TAU), 0, math.radians(-d) + 0.06 * math.sin((t + k * 0.05) * TAU)))
    anim(fn)
