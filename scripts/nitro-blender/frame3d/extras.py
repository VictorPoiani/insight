"""Extras: guirlanda natalina, tiara de cristal, onça-pintada, ninja, carnaval, observador."""
import math, random
import bpy
from mathutils import Vector
from kit import *
from registry import frame

TAU = math.tau

# ----------------------------------------------------------------------------- guirlanda natalina
@frame('xmas-wreath')
def xmas_wreath():
    rr = random.Random(5)
    pine = [mat('pine1', '#1f6b3a', 0.7), mat('pine2', '#2e8b4a', 0.7), mat('pine3', '#174f2b', 0.7)]
    torus((0, 0, -0.005), 0.29, 0.03, pine[2], seg=96, line=False, scale=(1, 1, 0.5))
    for k in range(150):
        d = rr.uniform(0, 360); r = 0.29 + rr.uniform(-0.035, 0.035)
        leaf(tuple(polar(d, r, rr.uniform(0.0, 0.02))), rr.uniform(0.022, 0.032), pine[k % 3],
             ang=math.radians(-d) + math.pi / 2 + rr.uniform(-0.8, 0.8), W=0.18, line=(k % 4 == 0))
    red = mat('berry', '#d61f2c', 0.2, coat=1.0)
    for k in range(22):
        d = rr.uniform(0, 360)
        for j in range(3):
            ball(tuple(polar(d + j * 2.2, 0.29 + rr.uniform(-0.02, 0.02), 0.03)), 0.008, red)
    # pinhas
    cone_m = mat('pinecone', '#7a4a2a', 0.8)
    for d in (70, 160, 250):
        ball(tuple(polar(d, 0.3, 0.03)), 0.014, cone_m, scale=(1, 1.5, 0.8), rot=(0, 0, math.radians(-d)))
    # laço vermelho embaixo
    bow = empty('bow', tuple(polar(180, 0.31, 0.05)))
    bm = mat('bow', '#c8102e', 0.35, sss=0.1, coat=0.5)
    for sx in (-1, 1):
        slab([(0, 0), (sx * 0.05, 0.03), (sx * 0.06, -0.005), (sx * 0.045, -0.025)], 0.014, bm, parent=bow, bevel=0.5)
        flatband([(sx * 0.005, -0.005, 0), (sx * 0.015, -0.04, 0.002), (sx * 0.03, -0.075, 0)], 0.018, bm, parent=bow, taper=[1, 1, 1.2])
    ball((0, 0, 0.006), 0.013, bm, scale=(1, 0.8, 0.7), parent=bow)
    wobble(bow, amp_rot=(0, 0, 0.06))
    # luzinhas piscando
    bulbs = []
    cols = ['#ffd54a', '#ff5a5a', '#5ad1ff', '#7dff8a']
    for k in range(18):
        d = k * 20 + 5
        m = mat('bulb%d' % k, cols[k % 4], 0.2, emit=3.0)
        b = ball(tuple(polar(d, 0.29 + 0.03 * math.sin(k * 1.7), 0.035)), 0.006, m, line=False)
        bulbs.append((m, k))
    def fn(t, f):
        for m, k in bulbs:
            node = m.node_tree.nodes.get('Principled BSDF')
            s = 0.3 + 4.0 * (0.5 + 0.5 * math.cos((t * 2 + (k % 4) / 4) * TAU))
            node.inputs['Emission Strength'].default_value = s
            node.inputs['Emission Strength'].keyframe_insert('default_value', frame=f)
    anim(fn)

# ----------------------------------------------------------------------------- tiara de cristal
@frame('crystal-tiara')
def crystal_tiara():
    silver = mat('silver', '#e8e6f0', 0.15, metal=1.0)
    pink = mat('pinkgem', '#ff7ab8', 0.03, trans=0.7, ior=1.6, coat=1.0, spec=0.8)
    clear = mat('cleargem', '#f3eaff', 0.02, trans=0.85, ior=1.7, coat=1.0, spec=0.9)
    root = empty('tiara', (0, 0, 0.03))
    # aro metálico no topo (arco de -70° a 70°)
    tube([tuple(polar(d, 0.27, 0)) for d in range(-75, 76, 10)], 0.006, silver, parent=root, name='band')
    tube([tuple(polar(d, 0.29, 0)) for d in range(-60, 61, 10)], 0.0035, silver, parent=root, name='band2')
    # picos: arcos filigranados com gemas
    gems = []
    for i, d in enumerate(range(-60, 61, 15)):
        h = 0.05 + 0.04 * math.cos(math.radians(d) * 1.4) ** 2
        if d == 0: h = 0.11
        base = polar(d, 0.272, 0); tip = polar(d, 0.272 + h, 0.01)
        for s in (-1, 1):
            tube([tuple(base), tuple(polar(d + s * 5, 0.272 + h * 0.5, 0.004)), tuple(tip)], 0.0025, silver, parent=root)
        g = ball(tuple(tip), 0.011 if d else 0.018, pink if i % 2 == 0 else clear, scale=(0.8, 1.3, 0.8), rot=(0, 0, math.radians(-d)), parent=root, seg=8)
        gems.append(g)
        ball(tuple(polar(d, 0.272 + h * 0.5, 0.006)), 0.006, clear, parent=root, seg=8)
    # brilhos (estrelinhas que piscam)
    spark = emit('spark', '#ffffff', 6)
    sparks = []
    for k in range(6):
        d = -60 + k * 24
        sp = slab(star_pts(0.014, 0.0035, 4), 0.001, spark, loc=tuple(polar(d, 0.36 + 0.02 * (k % 2), 0.06)), line=False)
        sparks.append((sp, k))
    def fn(t, f):
        for sp, k in sparks:
            u = (t * 2 + k / 6) % 1
            s = max(0.0001, math.sin(math.pi * min(1, u * 3)) if u < 0.34 else 0.0001)
            key(sp, f, scale=(s, s, 1), rot=(0, 0, u * 2))
        key(root, f, rot=(0, 0, 0.03 * math.sin(t * TAU)))
    anim(fn)

# ----------------------------------------------------------------------------- onça-pintada
@frame('jaguar')
def jaguar():
    fur = mat('jfur', '#eaa13a', 0.7, sss=0.15); belly = mat('jbelly', '#fbe9c8', 0.7, sss=0.1)
    spot = mat('jspot', '#2a1a12', 0.7)
    rr = random.Random(7)
    # cipó em volta do avatar com folhas de selva
    vine = mat('jvine', '#5b4a2a', 0.8)
    tube([tuple(polar(d, 0.272 + 0.01 * math.sin(math.radians(d) * 5), -0.004 + 0.008 * math.sin(math.radians(d) * 3))) for d in range(0, 361, 12)], 0.007, vine, name='vine')
    lm = [mat('jleaf1', '#1f8a4c', 0.55), mat('jleaf2', '#2fb36a', 0.55), mat('jleaf3', '#167a3e', 0.55)]
    fronds = []
    for k in range(16):
        d = 100 + k * 10.5 + rr.uniform(-4, 4)
        L = rr.uniform(0.06, 0.1)
        fr = empty('jl', tuple(polar(d, 0.28, 0.01 + 0.002 * k)), (0, 0, math.radians(-d) + math.pi / 2 + rr.uniform(-0.9, 0.9) - 0.0))
        slab(leaf_pts(L, 0.36), 0.004, lm[k % 3], parent=fr, bevel=0.3)
        fronds.append((fr, fr.rotation_euler.z, k))
    # onça deitada no topo, seguindo a curva
    root = empty('jag', tuple(polar(-8, 0.3, 0.05)), (0, 0, 0.14)); root.scale = (1.55,) * 3
    body = blob([((-0.075, -0.004, 0), 0.04, (1.5, 0.9, 0.8)), ((0.0, 0.002, 0), 0.042, (1.4, 0.95, 0.85)), ((0.06, -0.002, 0), 0.036)], fur, parent=root, name='jbody')
    blob([((-0.01, -0.024, 0.012), 0.03, (2.6, 0.5, 0.5))], belly, parent=root, name='jbel', line=False)
    head = empty('jhead', (0.105, 0.012, 0.012), parent=root)
    blob([((0, 0, 0), 0.036, (1.05, 1.0, 0.9)), ((0.016, -0.014, 0.006), 0.02, (1.1, 0.8, 0.8))], fur, parent=head, name='jskull')
    ball((0.02, -0.016, 0.022), 0.014, belly, scale=(1.3, 0.8, 0.6), parent=head, line=False)
    ball((0.032, -0.01, 0.03), 0.006, mat('jnose', '#3a2420', 0.4), scale=(1.3, 0.8, 0.7), parent=head, line=False)
    for sx in (-1, 1):
        ex = 0.0 + sx * 0.02
        ball((ex - 0.004, 0.03, 0.004), 0.012, fur, scale=(1, 1, 0.6), parent=head)
        ball((ex - 0.004, 0.031, 0.01), 0.006, spot, scale=(1, 1, 0.35), parent=head, line=False)
    eye((-0.002, 0.008, 0.03), 0.0065, parent=head, look=(0.3, -0.2))
    eye((0.022, 0.01, 0.028), 0.006, parent=head, look=(0.3, -0.2))
    # rosetas: anel de 4–5 manchas em volta de um centro mais escuro
    dk = mat('jfur2', '#c9781f', 0.7)
    for k in range(13):
        x = -0.12 + k * 0.016 + rr.uniform(-0.004, 0.004); y = rr.uniform(-0.016, 0.022)
        cz = 0.032 - 0.012 * abs(y) / 0.02
        ball((x, y, cz), 0.006, dk, scale=(1, 1, 0.3), parent=root, line=False)
        for j in range(5):
            a = j / 5 * TAU + rr.uniform(-0.3, 0.3)
            ball((x + math.cos(a) * 0.009, y + math.sin(a) * 0.008, cz + 0.001), 0.0032, spot, scale=(1.3, 0.9, 0.4), rot=(0, 0, a + 1.57), parent=root, line=False)
    # patas da frente penduradas sobre o aro
    for x in (0.07, 0.035):
        blob([((x, -0.03, 0.02), 0.014, (0.9, 1.4, 0.8)), ((x + 0.002, -0.05, 0.024), 0.013, (1.1, 0.9, 0.8))], fur, parent=root, name='jpaw')
    blob([((-0.1, -0.03, 0.018), 0.016, (1.1, 1.2, 0.8))], fur, parent=root, name='jhind')
    # cauda balançando atrás
    tail = empty('jtail', (-0.12, 0.004, -0.004), parent=root)
    tpts = [(0, 0, 0), (-0.035, -0.015, 0.0), (-0.05, -0.05, 0.002), (-0.045, -0.09, 0.004)]
    tube(tpts, 0.009, fur, taper=[1, 1, 0.9, 0.75], parent=tail)
    for k in range(1, 4):
        tp = tpts[k]
        ball((tp[0], tp[1], tp[2] + 0.006), 0.005, spot, scale=(1.2, 0.8, 0.4), parent=tail, line=False)
    def fn(t, f):
        key(tail, f, rot=(0, 0, 0.3 * math.sin(t * TAU)))
        key(head, f, rot=(0, 0, 0.05 * math.sin(t * TAU + 0.6)))
        key(body, f, scale=(1, 1 + 0.03 * math.sin(t * TAU * 2), 1))
        for fr, z0, k in fronds:
            key(fr, f, rot=(0, 0, z0 + 0.06 * math.sin((t + k * 0.13) * TAU)))
    anim(fn)

# ----------------------------------------------------------------------------- ninja
@frame('ninja')
def ninja():
    cloth = mat('ncloth', '#1c2340', 0.8); plate = mat('nplate', '#c9ced8', 0.2, metal=1.0)
    red = mat('nred', '#c62828', 0.6, sss=0.1)
    # bandana amarrada no topo com placa
    torus((0, 0, -0.005), 0.29, 0.024, cloth, seg=128, scale=(1, 1, 0.45))
    pl = box(tuple(polar(0, 0.29, 0.012)), (0.09, 0.045, 0.01), plate, bevel=0.3)
    torus(tuple(polar(-8, 0.29, 0.02)), 0.008, 0.002, mat('netch', '#555d6c', 0.3, metal=1.0), line=False, seg=24, mseg=6)
    # pontas do nó esvoaçando à esquerda
    tails = []
    for k in range(2):
        b = polar(-50, 0.3, 0.01)
        e = flatband([tuple(b), tuple(b + Vector((-0.05, 0.03 + k * 0.02, 0))), tuple(b + Vector((-0.11, 0.035 + k * 0.03, 0))), tuple(b + Vector((-0.16, 0.02 + k * 0.04, 0)))],
                   0.024, red, thick=0.004, name='tail', taper=[0.7, 1, 1, 0.8])
        tails.append(e)
    # kunais cruzadas embaixo à direita
    kn = empty('kunai', tuple(polar(130, 0.31, 0.04))); kn.scale = (1.6,) * 3
    for s in (-1, 1):
        k = empty('k', (0, 0, 0.004 * s), (0, 0, s * 0.55), parent=kn)
        cone((0, 0.05, 0), 0.012, 0.0, 0.05, plate, rot=(-math.pi / 2, 0, 0), verts=4, parent=k)
        cyl((0, 0.0, 0), 0.004, 0.05, mat('nwrap', '#3a2a1e', 0.9), rot=(math.pi / 2, 0, 0), parent=k)
        torus((0, -0.03, 0), 0.007, 0.0018, plate, rot=(0, math.pi / 2, 0), parent=k, seg=16, mseg=6)
    # shuriken girando à esquerda-baixo
    sh = empty('shur', tuple(polar(235, 0.33, 0.04)))
    slab(star_pts(0.034, 0.011, 4), 0.004, plate, parent=sh, bevel=0.3)
    cyl((0, 0, 0), 0.006, 0.006, mat('nhole', '#1a1a1a', 0.5), parent=sh)
    # fumaça
    smoke = mat('nsmoke', '#d7dbe3', 0.9, alpha=0.8)
    puffs = []
    for k in range(7):
        p = ball(tuple(polar(200 + k * 8, 0.33, 0.01)), 0.03 + 0.006 * (k % 3), smoke, line=False)
        puffs.append((p, k))
    def fn(t, f):
        key(sh, f, rot=(0.3, 0, -t * TAU * 2))
        for i, e in enumerate(tails):
            key(e, f, rot=(0.12 * math.sin((t + i * 0.3) * TAU * 2), 0, 0.05 * math.sin((t + i * 0.2) * TAU)))
        for p, k in puffs:
            u = (t + k / 7) % 1
            b = polar(195 + k * 9, 0.33, 0.01)
            s = 0.4 + 0.9 * u
            key(p, f, loc=b + Vector((0, 0.03 * u, 0)), scale=(s, s, s * 0.7) if u < 0.85 else (0.0001,) * 3)
    anim(fn)

# ----------------------------------------------------------------------------- carnaval
@frame('carnaval')
def carnaval():
    gold = mat('cgold', '#ffcc33', 0.25, metal=0.9)
    mask_m = mat('cmask', '#8e24aa', 0.3, coat=0.8)
    root = empty('cmask', tuple(polar(-28, 0.32, 0.05))); root.scale = (1.75,) * 3
    # máscara (dois lóbulos com furos)
    blob([((-0.03, 0, 0), 0.034, (1.3, 0.9, 0.45)), ((0.03, 0, 0), 0.034, (1.3, 0.9, 0.45)), ((0, -0.006, 0), 0.02, (1, 0.8, 0.5))],
         mask_m, parent=root, name='mask')
    for x in (-0.03, 0.03):
        ball((x, 0.002, 0.014), 0.012, mat('chole', '#1a0b24', 0.6), scale=(1.4, 0.75, 0.3), parent=root, line=False)
    tube([(-0.065, 0.01, 0.004), (-0.03, 0.03, 0.006), (0.0, 0.012, 0.006), (0.03, 0.03, 0.006), (0.065, 0.01, 0.004)], 0.003, gold, parent=root, line=False)
    for x in (-0.04, -0.02, 0.02, 0.04):
        ball((x, -0.02, 0.008), 0.004, mat('cgem', '#29e3ff', 0.05, coat=1.0, emit=0.5), parent=root, line=False, seg=8)
    # plumas
    plumes = []
    pcols = ['#ff3d7f', '#ffd400', '#00c2a8', '#ff7a00', '#7c4dff']
    for k in range(5):
        a = -0.7 + k * 0.35
        pl = empty('plume', (0.045, 0.025, -0.004), (0, 0, a), parent=root)
        slab(leaf_pts(0.11, 0.26), 0.003, mat('plume' + pcols[k], pcols[k], 0.6, sss=0.2), parent=pl, rot=(0, 0, math.pi / 2), bevel=0.4)
        plumes.append((pl, a, k))
    # serpentinas no aro
    for i, c in enumerate(['#ff3d7f', '#00b0ff', '#ffd400', '#00c853']):
        pts = [tuple(polar(d, 0.29 + 0.018 * math.sin(math.radians(d) * 9 + i * 1.6), 0.01 + 0.012 * math.cos(math.radians(d) * 9 + i * 1.6))) for d in range(90 + i * 20, 300 + i * 10, 6)]
        tube(pts, 0.0035, mat('serp' + c, c, 0.5), line=False, name='serp')
    # confete caindo
    confs = []
    rr = random.Random(11)
    for k in range(26):
        c = pcols[k % 5]
        cf = box((0, 0, 0), (0.018, 0.011, 0.002), mat('conf' + c, c, 0.5), bevel=0.1, line=False)
        x = rr.uniform(-0.38, 0.38); y0 = rr.uniform(0.2, 0.42)
        if math.hypot(x, y0) < 0.27: x = math.copysign(0.3, x)
        confs.append((cf, x, y0, rr.random(), rr.uniform(-0.03, 0.03)))
    def fn(t, f):
        for cf, x, y0, ph, sw in confs:
            u = (t + ph) % 1
            key(cf, f, loc=(x + sw * math.sin(u * TAU * 2), y0 - 0.5 * u, 0.08), rot=(u * 9 + ph * 5, u * 6, u * 4 + ph), scale=(1,) * 3 if 0.03 < u < 0.97 else (0.0001,) * 3)
        for pl, a, k in plumes:
            key(pl, f, rot=(0, 0, a + 0.08 * math.sin((t + k * 0.15) * TAU)))
        key(root, f, rot=(0, 0, 0.05 * math.sin(t * TAU)))
    anim(fn)

# ----------------------------------------------------------------------------- observador (patente 0)
@frame('tier-0')
def tier0():
    slate = mat('slate', '#64748b', 0.35, metal=0.6, coat=0.5)
    dark = mat('slate2', '#334155', 0.5, metal=0.4)
    torus((0, 0, 0), 0.272, 0.014, slate, seg=160, scale=(1, 1, 0.7))
    torus((0, 0, 0.004), 0.296, 0.005, dark, seg=160, line=False)
    # 4 rebites
    for d in (0, 90, 180, 270):
        ball(tuple(polar(d, 0.272, 0.012)), 0.009, mat('rivet', '#cbd5e1', 0.2, metal=1.0), scale=(1, 1, 0.6))
    # reflexo que percorre o aro
    ld = bpy.data.lights.new('sweep', 'POINT'); ld.energy = 2; ld.shadow_soft_size = 0.02
    gl = bpy.data.objects.new('sweep', ld); link(gl)
    def fn(t, f):
        key(gl, f, loc=polar(t * 360, 0.29, 0.08))
    anim(fn)
