"""
Presets dos efeitos volumétricos das molduras (lidos por ring.py e post.py).

Geometria comum: tela 1×1, avatar no centro com raio R = 0.25 (igual ao shader).
Cada efeito é um volume em volta do anel, moldado por ruído 4D em loop perfeito.

Campos da cena (ring.py):
  k        nº de "línguas" ao redor do anel        radial  esticamento para fora
  speed    velocidade para fora                    evol    quanto o ruído muda no tempo
  spin     voltas completas por loop (redemoinho)  twist   espiral (gira mais longe do anel)
  H0/Htop  altura base / extra no topo             contrast, sharp, cut: forma da chama
  rim      brilho colado na foto                   stops   rampa de cor (0 = ponta, 1 = miolo)
  hue      mistura de cor por região (0 = só calor)
  density, scatter: fumaça; emit, emit_pow: luz
Campos do acabamento (post.py): exposure, glow, glow_r, parts (partículas), parts_color
"""

PRESETS = {
    'fire': dict(
        k=7.0, radial=16.0, speed=4.0, evol=1.3, spin=0, twist=0.0,
        detail=6.0, rough=0.55, distortion=0.35,
        H0=0.07, Htop=0.12, contrast=3.4, sharp=2.4, cut=0.1, rim=1.6,
        stops=[(0.0, (0.25, 0.0, 0.0)), (0.12, (0.65, 0.02, 0.0)), (0.3, (1.0, 0.1, 0.0)),
               (0.5, (1.0, 0.32, 0.0)), (0.72, (1.0, 0.62, 0.06)), (1.0, (1.0, 0.92, 0.55))],
        hue=0.0, density=1.2, scatter=(0.6, 0.12, 0.02), emit=18.0, emit_pow=1.2,
        exposure=1.35, glow=0.3, glow_r=(0.012, 0.035),
        parts='embers', parts_color=(5.0, 2.2, 0.6),
        ink=(0.5, 0.06, 0.02, 0.85),
    ),
    # energia dourada em espigões, sobe por igual em volta (não é fogueira)
    'aura': dict(
        k=11.0, radial=11.0, speed=6.0, evol=1.8, spin=0, twist=0.0,
        detail=4.0, rough=0.5, distortion=0.2,
        H0=0.085, Htop=0.03, contrast=4.2, sharp=3.0, cut=0.12, rim=2.2,
        stops=[(0.0, (0.35, 0.12, 0.0)), (0.15, (0.85, 0.35, 0.0)), (0.38, (1.0, 0.6, 0.02)),
               (0.62, (1.0, 0.8, 0.15)), (0.82, (1.0, 0.93, 0.5)), (1.0, (1.0, 1.0, 0.88))],
        hue=0.0, density=0.8, scatter=(0.8, 0.5, 0.05), emit=22.0, emit_pow=1.1,
        exposure=1.4, glow=0.45, glow_r=(0.012, 0.045),
        parts='sparks', parts_color=(4.5, 3.6, 1.2),
        ink=(0.5, 0.26, 0.0, 0.7),
    ),
    # chama de espírito: azul-gelo, translúcida, ondula para cima
    'spirit': dict(
        k=6.0, radial=13.0, speed=3.0, evol=1.0, spin=0, twist=0.0,
        detail=5.0, rough=0.6, distortion=0.5,
        H0=0.07, Htop=0.08, contrast=3.0, sharp=2.0, cut=0.08, rim=2.0,
        stops=[(0.0, (0.0, 0.03, 0.25)), (0.18, (0.02, 0.18, 0.75)), (0.4, (0.1, 0.45, 1.0)),
               (0.65, (0.35, 0.75, 1.0)), (0.85, (0.7, 0.92, 1.0)), (1.0, (0.95, 1.0, 1.0))],
        hue=0.0, density=0.9, scatter=(0.2, 0.4, 0.9), emit=18.0, emit_pow=1.2,
        exposure=1.35, glow=0.45, glow_r=(0.012, 0.04),
        parts='wisps', parts_color=(1.6, 3.2, 5.0),
    ),
    # nebulosa: gás rosa/violeta girando em espiral com estrelas
    'nebula': dict(
        k=2.6, radial=5.5, speed=0.4, evol=0.6, spin=1, twist=7.0,
        detail=7.0, rough=0.62, distortion=1.0,
        H0=0.12, Htop=0.0, contrast=3.0, sharp=1.5, cut=0.05, rim=1.4,
        stops=[(0.0, (0.06, 0.0, 0.18)), (0.2, (0.3, 0.02, 0.55)), (0.42, (0.75, 0.1, 0.8)),
               (0.62, (1.0, 0.3, 0.75)), (0.82, (1.0, 0.65, 0.9)), (1.0, (1.0, 0.92, 1.0))],
        hue=0.6, hue_stops=[(0.0, (0.25, 0.1, 0.9)), (0.5, (0.85, 0.15, 0.85)), (1.0, (1.0, 0.35, 0.55))],
        density=0.9, scatter=(0.4, 0.1, 0.6), emit=14.0, emit_pow=1.15,
        exposure=1.4, glow=0.4, glow_r=(0.012, 0.045),
        parts='stars', parts_color=(3.0, 2.4, 3.6),
    ),
    # aurora: cortinas de luz em raios, verde-água a violeta, girando devagar
    'aurora': dict(
        k=13.0, radial=3.2, speed=0.8, evol=0.9, spin=1, twist=0.0,
        detail=3.0, rough=0.45, distortion=0.15,
        H0=0.11, Htop=0.0, contrast=3.4, sharp=1.7, cut=0.08, rim=1.0,
        stops=[(0.0, (0.0, 0.05, 0.08)), (0.3, (0.0, 0.4, 0.35)), (0.6, (0.1, 0.85, 0.6)),
               (1.0, (0.75, 1.0, 0.9))],
        hue=0.8, hue_stops=[(0.0, (0.1, 0.95, 0.65)), (0.45, (0.15, 0.75, 0.95)), (0.75, (0.55, 0.35, 1.0)), (1.0, (0.95, 0.35, 0.8))],
        density=0.5, scatter=(0.1, 0.5, 0.4), emit=14.0, emit_pow=1.1,
        exposure=1.45, glow=0.5, glow_r=(0.014, 0.05),
        parts='stars', parts_color=(3.2, 4.2, 4.0),
    ),
    # sombras: fumaça roxa quase preta que se arrasta, com olhos na escuridão
    'shadow': dict(
        k=4.0, radial=9.0, speed=1.2, evol=0.7, spin=0, twist=2.0,
        detail=6.0, rough=0.62, distortion=0.9,
        H0=0.115, Htop=0.0, contrast=3.2, sharp=1.8, cut=0.05, rim=1.6,
        stops=[(0.0, (0.0, 0.0, 0.02)), (0.35, (0.08, 0.01, 0.22)), (0.7, (0.35, 0.08, 0.75)),
               (1.0, (0.72, 0.45, 1.0))],
        hue=0.0, density=7.0, scatter=(0.03, 0.0, 0.06), emit=6.0, emit_pow=1.8,
        exposure=1.3, glow=0.25, glow_r=(0.01, 0.03),
        parts='eyes', parts_color=(2.2, 5.0, 0.8),
    ),

    # ---------------- molduras novas (dez/2026) ----------------
    # anel de plasma: filamentos magenta/ciano presos num campo magnético que gira
    'plasma': dict(
        k=6.0, radial=6.0, speed=1.2, evol=1.6, spin=1, twist=2.2,
        detail=3.0, rough=0.45, distortion=0.6, ridge=8.0,
        H0=0.085, Htop=0.0, contrast=3.8, sharp=2.8, cut=0.14, rim=2.2,
        stops=[(0.0, (0.05, 0.0, 0.2)), (0.2, (0.35, 0.02, 0.7)), (0.45, (0.9, 0.1, 0.85)),
               (0.7, (0.3, 0.8, 1.0)), (1.0, (0.92, 1.0, 1.0))],
        hue=0.55, hue_stops=[(0.0, (1.0, 0.2, 0.8)), (0.5, (0.55, 0.3, 1.0)), (1.0, (0.15, 0.85, 1.0))],
        density=0.6, scatter=(0.4, 0.2, 0.8), emit=20.0, emit_pow=1.1,
        exposure=1.4, glow=0.55, glow_r=(0.012, 0.05),
        parts='sparks', parts_color=(2.6, 3.8, 5.0),
    ),
    # halo de água-viva: sino que respira e tentáculos translúcidos pendurados
    'jellyfish': dict(
        k=5.0, radial=2.2, speed=1.0, evol=0.7, spin=0, twist=0.9,
        detail=2.0, rough=0.4, distortion=0.35, ridge=5.0, pulse=0.22,
        H0=0.03, Htop=0.0, Hbot=0.2, contrast=3.0, sharp=2.2, cut=0.08, rim=3.2,
        stops=[(0.0, (0.05, 0.0, 0.18)), (0.25, (0.35, 0.08, 0.6)), (0.5, (0.85, 0.3, 0.85)),
               (0.75, (0.5, 0.85, 1.0)), (1.0, (0.95, 1.0, 1.0))],
        hue=0.5, hue_stops=[(0.0, (1.0, 0.45, 0.85)), (0.5, (0.6, 0.5, 1.0)), (1.0, (0.3, 0.95, 1.0))],
        density=0.5, scatter=(0.3, 0.5, 0.9), emit=15.0, emit_pow=1.15,
        exposure=1.4, glow=0.5, glow_r=(0.012, 0.045),
        parts='wisps', parts_color=(2.6, 3.4, 5.0),
    ),
    # vórtice de areia: redemoinho de duna fina e grãos dourados
    'sandstorm': dict(
        k=4.0, radial=7.0, speed=0.9, evol=0.7, spin=1, twist=9.0,
        detail=8.0, rough=0.65, distortion=1.1,
        H0=0.11, Htop=0.02, contrast=3.0, sharp=1.8, cut=0.06, rim=1.2,
        stops=[(0.0, (0.12, 0.05, 0.01)), (0.25, (0.45, 0.22, 0.05)), (0.5, (0.85, 0.55, 0.18)),
               (0.75, (1.0, 0.8, 0.45)), (1.0, (1.0, 0.95, 0.8))],
        hue=0.0, density=2.6, scatter=(0.7, 0.5, 0.25), emit=9.0, emit_pow=1.2,
        exposure=1.4, glow=0.25, glow_r=(0.01, 0.035),
        parts='sparks', parts_color=(4.0, 3.0, 1.4),
        ink=(0.35, 0.2, 0.05, 0.8),
    ),
    # coroa de gelo quebrando: lascas de cristal rachando e se soltando no alto
    'icecrown': dict(
        k=9.0, radial=5.0, speed=0.5, evol=0.35, spin=0, twist=0.0,
        detail=0.6, rough=0.3, distortion=0.0,
        cells=3.2, crack_w=0.06, body=0.38, crack=2.4, cell_evol=0.2,
        H0=0.06, Htop=0.11, contrast=5.5, sharp=4.0, cut=0.14, rim=1.6,
        stops=[(0.0, (0.0, 0.05, 0.2)), (0.25, (0.05, 0.3, 0.7)), (0.5, (0.3, 0.7, 1.0)),
               (0.75, (0.7, 0.92, 1.0)), (1.0, (1.0, 1.0, 1.0))],
        hue=0.0, density=2.4, scatter=(0.6, 0.85, 1.0), emit=13.0, emit_pow=1.1,
        exposure=1.4, glow=0.3, glow_r=(0.008, 0.03),
        parts='sparks', parts_color=(3.6, 4.4, 5.0),
        ink=(0.05, 0.2, 0.45, 0.7),
    ),
    # nebulosa de bolso: uma galáxia de dois braços cabendo na moldura
    'pocketnebula': dict(
        k=2.0, radial=4.0, speed=0.3, evol=0.5, spin=1, twist=14.0,
        detail=7.0, rough=0.6, distortion=0.7,
        H0=0.14, Htop=0.0, contrast=3.9, sharp=1.9, cut=0.06, rim=1.6,
        stops=[(0.0, (0.0, 0.03, 0.12)), (0.2, (0.02, 0.2, 0.4)), (0.45, (0.1, 0.6, 0.7)),
               (0.7, (1.0, 0.75, 0.35)), (0.88, (1.0, 0.92, 0.7)), (1.0, (1.0, 1.0, 0.95))],
        hue=0.6, hue_stops=[(0.0, (0.15, 0.85, 0.9)), (0.5, (0.55, 0.35, 1.0)), (1.0, (1.0, 0.7, 0.3))],
        density=1.2, scatter=(0.3, 0.3, 0.6), emit=19.0, emit_pow=1.15,
        exposure=1.45, glow=0.45, glow_r=(0.012, 0.05),
        parts='stars', parts_color=(3.6, 3.6, 3.0),
        ink=(0.08, 0.12, 0.3, 0.45),
    ),
    # anel de lava resfriando: crosta preta em placas com rachaduras ainda em brasa
    'lavacool': dict(
        k=4.0, radial=6.0, speed=0.35, evol=0.35, spin=0, twist=0.0,
        detail=4.0, rough=0.5, distortion=0.2,
        cells=2.4, crack_w=0.08, body=0.1, crack=1.7, cell_evol=0.3,
        H0=0.1, Htop=0.0, contrast=0.9, sharp=9.0, cut=0.0, rim=0.8,
        stops=[(0.0, (0.1, 0.07, 0.06)), (0.2, (0.22, 0.1, 0.06)), (0.32, (0.6, 0.08, 0.0)),
               (0.55, (1.0, 0.3, 0.0)), (0.8, (1.0, 0.65, 0.1)), (1.0, (1.0, 0.95, 0.6))],
        hue=0.0, density=30.0, scatter=(0.025, 0.018, 0.015), emit=9.0, emit_pow=1.6,
        exposure=1.35, glow=0.3, glow_r=(0.01, 0.035),
        parts='embers', parts_color=(5.0, 2.0, 0.5),
        ink=(0.25, 0.04, 0.02, 0.8),
    ),
    # ---------------- pacote 3 (dez/2026): molduras que eram só SVG ----------------
    # nuvem de tempestade: filamentos de raio azul-branco crepitando em volta
    'thunder': dict(
        k=5.0, radial=5.0, speed=2.2, evol=2.6, spin=0, twist=1.2,
        detail=2.0, rough=0.45, distortion=0.9, ridge=10.0,
        H0=0.04, Htop=0.02, contrast=5.0, sharp=4.0, cut=0.3, rim=2.6,
        stops=[(0.0, (0.02, 0.02, 0.15)), (0.25, (0.1, 0.2, 0.7)), (0.5, (0.3, 0.55, 1.0)),
               (0.75, (0.7, 0.85, 1.0)), (1.0, (1.0, 1.0, 1.0))],
        hue=0.0, density=0.9, scatter=(0.4, 0.5, 1.0), emit=26.0, emit_pow=1.05,
        exposure=1.45, glow=0.6, glow_r=(0.012, 0.05),
        parts='sparks', parts_color=(3.4, 4.0, 5.0),
        ink=(0.04, 0.08, 0.35, 0.6),
    ),
    # noite das bruxas: fogo-fátuo verde-ácido com miolo violeta
    'witchfire': dict(
        k=6.0, radial=13.0, speed=3.2, evol=1.2, spin=0, twist=0.6,
        detail=5.0, rough=0.58, distortion=0.55,
        H0=0.07, Htop=0.1, contrast=3.2, sharp=2.3, cut=0.1, rim=1.8,
        stops=[(0.0, (0.08, 0.0, 0.18)), (0.18, (0.35, 0.05, 0.6)), (0.4, (0.25, 0.75, 0.1)),
               (0.65, (0.55, 1.0, 0.2)), (0.85, (0.85, 1.0, 0.6)), (1.0, (1.0, 1.0, 0.9))],
        hue=0.0, density=1.0, scatter=(0.3, 0.8, 0.2), emit=18.0, emit_pow=1.2,
        exposure=1.35, glow=0.4, glow_r=(0.012, 0.04),
        parts='wisps', parts_color=(2.4, 5.0, 1.2),
        ink=(0.15, 0.02, 0.3, 0.75),
    ),
    # patente 1: cobre recém-forjado, brasas laranja subindo da bigorna
    'copper': dict(
        k=10.0, radial=9.0, speed=2.0, evol=1.0, spin=0, twist=0.0,
        detail=3.0, rough=0.5, distortion=0.3,
        H0=0.05, Htop=0.03, contrast=3.6, sharp=2.6, cut=0.14, rim=2.0,
        stops=[(0.0, (0.15, 0.04, 0.01)), (0.3, (0.55, 0.18, 0.05)), (0.6, (0.9, 0.45, 0.18)),
               (0.85, (1.0, 0.72, 0.45)), (1.0, (1.0, 0.92, 0.8))],
        hue=0.0, density=1.4, scatter=(0.7, 0.35, 0.15), emit=14.0, emit_pow=1.2,
        exposure=1.35, glow=0.3, glow_r=(0.01, 0.035),
        parts='embers', parts_color=(5.0, 2.4, 0.8),
        ink=(0.3, 0.1, 0.02, 0.8),
    ),
    # patente 2: aço polido, brilho frio que corre em volta como reflexo de lâmina
    'steel': dict(
        k=3.0, radial=4.0, speed=0.3, evol=0.4, spin=1, twist=1.5,
        detail=2.0, rough=0.4, distortion=0.15, ridge=6.0,
        H0=0.04, Htop=0.0, contrast=3.6, sharp=3.0, cut=0.12, rim=3.0,
        stops=[(0.0, (0.05, 0.07, 0.12)), (0.3, (0.25, 0.32, 0.42)), (0.6, (0.55, 0.68, 0.85)),
               (0.85, (0.8, 0.9, 1.0)), (1.0, (1.0, 1.0, 1.0))],
        hue=0.0, density=1.8, scatter=(0.5, 0.6, 0.8), emit=22.0, emit_pow=1.05,
        exposure=1.5, glow=0.4, glow_r=(0.01, 0.035),
        parts='sparks', parts_color=(3.6, 4.2, 5.0),
        ink=(0.08, 0.12, 0.22, 0.9),
    ),
    # patente 3: ouro escovado com labaredas nobres e poeira dourada
    'goldflare': dict(
        k=9.0, radial=10.0, speed=3.0, evol=1.4, spin=0, twist=0.0,
        detail=4.0, rough=0.5, distortion=0.25,
        H0=0.065, Htop=0.06, contrast=3.8, sharp=2.8, cut=0.12, rim=2.2,
        stops=[(0.0, (0.25, 0.1, 0.0)), (0.2, (0.6, 0.3, 0.0)), (0.45, (0.95, 0.6, 0.05)),
               (0.7, (1.0, 0.82, 0.25)), (0.9, (1.0, 0.95, 0.6)), (1.0, (1.0, 1.0, 0.9))],
        hue=0.0, density=0.9, scatter=(0.8, 0.6, 0.1), emit=20.0, emit_pow=1.1,
        exposure=1.4, glow=0.45, glow_r=(0.012, 0.045),
        parts='stars', parts_color=(5.0, 4.2, 1.6),
        ink=(0.45, 0.25, 0.0, 0.7),
    ),
    # garota mágica: poeira estelar rosa e lilás girando como fita de transformação
    'stardust': dict(
        k=3.0, radial=4.5, speed=0.5, evol=0.7, spin=1, twist=6.0,
        detail=6.0, rough=0.6, distortion=0.8,
        H0=0.1, Htop=0.0, contrast=3.4, sharp=1.9, cut=0.07, rim=1.8,
        stops=[(0.0, (0.15, 0.0, 0.2)), (0.25, (0.6, 0.1, 0.55)), (0.5, (1.0, 0.4, 0.75)),
               (0.75, (1.0, 0.75, 0.92)), (1.0, (1.0, 1.0, 1.0))],
        hue=0.5, hue_stops=[(0.0, (1.0, 0.4, 0.8)), (0.5, (0.75, 0.5, 1.0)), (1.0, (0.5, 0.85, 1.0))],
        density=0.7, scatter=(0.9, 0.5, 0.9), emit=17.0, emit_pow=1.15,
        exposure=1.4, glow=0.5, glow_r=(0.012, 0.045),
        parts='stars', parts_color=(5.0, 4.0, 5.0),
        ink=(0.4, 0.05, 0.35, 0.6),
    ),
    # cupido: névoa rosada que pulsa como batimento
    'lovemist': dict(
        k=4.0, radial=5.0, speed=0.8, evol=0.8, spin=0, twist=1.0,
        detail=5.0, rough=0.55, distortion=0.5, pulse=0.25,
        H0=0.09, Htop=0.03, contrast=3.0, sharp=1.9, cut=0.08, rim=2.2,
        stops=[(0.0, (0.2, 0.0, 0.06)), (0.25, (0.65, 0.05, 0.25)), (0.5, (1.0, 0.3, 0.45)),
               (0.75, (1.0, 0.65, 0.72)), (1.0, (1.0, 0.95, 0.96))],
        hue=0.0, density=1.0, scatter=(0.9, 0.4, 0.5), emit=16.0, emit_pow=1.15,
        exposure=1.4, glow=0.45, glow_r=(0.012, 0.045),
        parts='wisps', parts_color=(5.0, 2.4, 3.2),
        ink=(0.45, 0.03, 0.15, 0.7),
    ),
}
