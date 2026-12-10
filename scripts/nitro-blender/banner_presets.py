"""
Banners do Nitro: camadas de luz (ruído 4D) somadas num plano 3:1.

Cada camada:
  scale (sx, sy)   frequência do ruído (sy pequeno = raios verticais)
  drift (dx, dy)   quanto o ruído anda por loop (voltas inteiras não precisam: o loop é por mistura)
  evol             quanto ele muda de forma por loop
  slant            inclina o ruído (raios de luz diagonais)
  warp (f, amp)    ondula na vertical (cortinas)
  ridge            vira filamentos
  lo, hi, gamma    contraste
  env              onde aparece: ('full',) · ('bottom', altura, curva) · ('top', altura, curva) · ('band', centro, meia altura, curva)
  stops            rampa de cor (pela intensidade, ou pela altura com color_by='height')
  emit, emit_pow   força da luz
Pós (banner_post.py): fundo em degradê, exposição e partículas.
"""

BANNERS = {
    'aurora': dict(
        bg=[(0.0, (2, 8, 20)), (0.55, (3, 18, 32)), (1.0, (12, 8, 34))],
        exposure=1.2,
        particles=('stars', 90, (230, 245, 255)),
        layers=[
            # raios finos da cortina
            dict(scale=(7.0, 0.22), drift=(0.18, 0.0), evol=0.6, detail=2.5, rough=0.6, ridge=1.6,
                 lo=0.3, hi=1.0, gamma=1.4, env=('curtain', 0.34, 0.07, 1.6, 0.2),
                 color_by='curtain',
                 stops=[(0.0, (0.25, 1.0, 0.55)), (0.25, (0.05, 0.95, 0.5)), (0.55, (0.15, 0.6, 0.85)),
                        (0.8, (0.6, 0.2, 1.0)), (1.0, (1.0, 0.3, 0.7))],
                 emit=4.2, emit_pow=1.1),
            # dobras largas (variação de brilho ao longo da cortina)
            dict(scale=(1.6, 0.3), drift=(-0.12, 0.0), evol=0.4, detail=1.5, rough=0.5,
                 lo=0.35, hi=0.9, gamma=1.2, env=('curtain', 0.34, 0.07, 1.6, 0.26),
                 color_by='curtain',
                 stops=[(0.0, (0.1, 0.9, 0.5)), (0.6, (0.1, 0.5, 0.7)), (1.0, (0.5, 0.2, 0.9))],
                 emit=1.6),
            # brilho difuso no céu
            dict(scale=(0.9, 0.9), drift=(0.08, 0.0), evol=0.3, detail=2.0, rough=0.5,
                 lo=0.35, hi=0.95, gamma=1.6, env=('band', 0.6, 0.5, 1.6),
                 stops=[(0.0, (0.0, 0.18, 0.12)), (1.0, (0.05, 0.45, 0.35))],
                 emit=0.6),
        ],
    ),
    'nebula': dict(
        bg=[(0.0, (6, 4, 18)), (0.5, (12, 6, 30)), (1.0, (20, 4, 26))],
        exposure=1.3,
        particles=('stars', 140, (255, 250, 255)),
        layers=[
            dict(scale=(1.3, 1.3), drift=(0.14, 0.04), evol=0.35, detail=6.0, rough=0.62, distortion=0.35,
                 lo=0.43, hi=0.86, gamma=1.7, env=('full',),
                 stops=[(0.0, (0.12, 0.04, 0.35)), (0.45, (0.85, 0.12, 0.55)), (0.8, (1.0, 0.55, 0.65)), (1.0, (1.0, 0.9, 0.95))],
                 emit=2.6, emit_pow=1.1),
            dict(scale=(2.4, 2.4), drift=(-0.1, 0.02), evol=0.45, detail=5.0, rough=0.6, distortion=0.2,
                 lo=0.5, hi=0.88, gamma=1.8, env=('full',),
                 stops=[(0.0, (0.05, 0.2, 0.7)), (1.0, (0.5, 0.85, 1.0))],
                 emit=1.4),
        ],
    ),
    'embers': dict(
        bg=[(0.0, (14, 5, 3)), (0.5, (22, 7, 4)), (1.0, (12, 4, 3))],
        exposure=1.2,
        particles=('embers', 60, (255, 190, 90)),
        layers=[
            dict(scale=(5.0, 3.2), drift=(0.05, 0.0), evol=1.0, detail=4.0, rough=0.55,
                 lo=0.42, hi=0.72, gamma=1.3, env=('bottom', 0.36, 1.1),
                 stops=[(0.0, (0.25, 0.02, 0.0)), (0.5, (1.0, 0.25, 0.02)), (0.85, (1.0, 0.6, 0.1)), (1.0, (1.0, 0.92, 0.6))],
                 emit=5.0, emit_pow=1.3),
            dict(scale=(3.0, 1.1), drift=(0.0, 0.7), evol=0.8, detail=3.0, rough=0.5, ridge=2.4,
                 lo=0.5, hi=1.0, gamma=1.5, env=('bottom', 0.85, 2.2),
                 stops=[(0.0, (0.5, 0.05, 0.0)), (1.0, (1.0, 0.4, 0.05))],
                 emit=0.9),
        ],
    ),
    'abyss': dict(
        bg=[(0.0, (1, 6, 16)), (0.5, (2, 10, 26)), (1.0, (1, 5, 14))],
        exposure=1.15,
        particles=('plankton', 80, (140, 255, 240)),
        layers=[
            dict(scale=(3.6, 0.12), drift=(0.14, 0.0), evol=0.35, detail=1.2, rough=0.5, slant=0.45,
                 lo=0.48, hi=0.92, gamma=2.0, env=('top', 1.1, 1.8),
                 color_by='height',
                 stops=[(0.0, (0.0, 0.08, 0.3)), (0.6, (0.05, 0.45, 0.8)), (1.0, (0.55, 0.95, 1.0))],
                 emit=2.2),
            dict(scale=(3.2, 2.2), drift=(0.2, 0.0), evol=0.6, detail=1.0, rough=0.4, ridge=3.0,
                 lo=0.55, hi=1.0, gamma=1.6, env=('top', 0.2, 2.2),
                 stops=[(0.0, (0.0, 0.35, 0.55)), (1.0, (0.45, 0.95, 1.0))],
                 emit=0.8),
        ],
    ),
    'plasma': dict(
        bg=[(0.0, (8, 4, 22)), (0.5, (14, 5, 34)), (1.0, (6, 8, 26))],
        exposure=1.1,
        particles=('stars', 40, (220, 240, 255)),
        layers=[
            dict(scale=(1.5, 1.5), drift=(0.3, 0.1), evol=0.8, detail=2.0, rough=0.45, ridge=9.0,
                 lo=0.72, hi=1.0, gamma=1.2, env=('full',),
                 stops=[(0.0, (0.45, 0.08, 1.0)), (0.6, (1.0, 0.35, 0.95)), (1.0, (1.0, 0.9, 1.0))],
                 emit=3.0),
            dict(scale=(2.1, 2.1), drift=(-0.25, 0.06), evol=0.9, detail=2.0, rough=0.45, ridge=10.0,
                 lo=0.76, hi=1.0, gamma=1.2, env=('full',),
                 stops=[(0.0, (0.0, 0.5, 1.0)), (1.0, (0.7, 1.0, 1.0))],
                 emit=2.4),
            dict(scale=(1.0, 1.0), drift=(0.1, 0.0), evol=0.3, detail=2.0, rough=0.5,
                 lo=0.3, hi=1.0, gamma=1.8, env=('full',),
                 stops=[(0.0, (0.15, 0.03, 0.35)), (1.0, (0.4, 0.1, 0.8))],
                 emit=0.5),
        ],
    ),
}
