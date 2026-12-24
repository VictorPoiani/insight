/**
 * Fontes dos Estilos de Nome (Insight Nitro). preload: false — o arquivo da
 * fonte só baixa quando algum nome usa o estilo.
 */
import {
  Audiowide,
  Bangers,
  Black_Ops_One,
  Bungee,
  Cabin_Sketch,
  Caveat,
  Cinzel,
  Creepster,
  Great_Vibes,
  Iceland,
  Instrument_Serif,
  Kalam,
  Limelight,
  Monoton,
  Orbitron,
  Pacifico,
  Pixelify_Sans,
  Poiret_One,
  Press_Start_2P,
  Rubik_Bubbles,
  Rubik_Burned,
  Rubik_Glitch,
  Rubik_Spray_Paint,
  Silkscreen,
  Special_Elite,
  Syne,
  Tilt_Neon,
  Unbounded,
  UnifrakturMaguntia,
  VT323,
} from 'next/font/google';

const pixel = Pixelify_Sans({ subsets: ['latin'], display: 'swap', preload: false, variable: '--nf-blocos' });
const arcade = Press_Start_2P({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-arcade' });
const orbit = Orbitron({ subsets: ['latin'], display: 'swap', preload: false, variable: '--nf-orbit' });
const cursiva = Pacifico({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-cursiva' });
const imperial = Cinzel({ subsets: ['latin'], display: 'swap', preload: false, variable: '--nf-imperial' });
const terror = Creepster({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-terror' });
const rua = Bungee({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-rua' });
const neon = Monoton({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-neon' });
const gibi = Bangers({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-gibi' });
const glitch = Rubik_Glitch({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-glitch' });
const gotica = UnifrakturMaguntia({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-gotica' });
const manuscrito = Caveat({ subsets: ['latin'], display: 'swap', preload: false, variable: '--nf-manuscrito' });
// estilos novos (dez/2026)
const holo = Syne({ subsets: ['latin'], display: 'swap', preload: false, weight: '800', variable: '--nf-holo' });
const crt = VT323({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-crt' });
const tubo = Tilt_Neon({ subsets: ['latin'], display: 'swap', preload: false, variable: '--nf-tubo' });
const caligrafia = Great_Vibes({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-caligrafia' });
const pixcrt = Silkscreen({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-pixcrt' });
const brasa = Rubik_Burned({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-brasa' });
const gelo = Iceland({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-gelo' });
const datilo = Special_Elite({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-datilo' });
const aquarela = Kalam({ subsets: ['latin'], display: 'swap', preload: false, weight: '700', variable: '--nf-aquarela' });
const spray = Rubik_Spray_Paint({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-spray' });
// 2ª leva (dez/2026)
const editorial = Instrument_Serif({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', style: 'italic', variable: '--nf-editorial' });
const geo = Unbounded({ subsets: ['latin'], display: 'swap', preload: false, weight: '700', variable: '--nf-geo' });
const deco = Poiret_One({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-deco' });
const giz = Cabin_Sketch({ subsets: ['latin'], display: 'swap', preload: false, weight: '700', variable: '--nf-giz' });
const bolha = Rubik_Bubbles({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-bolha' });
const estencil = Black_Ops_One({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-estencil' });
const vapor = Audiowide({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-vapor' });
const letreiro = Limelight({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--nf-letreiro' });

/** Classes com as variáveis CSS das fontes (aplicadas no <html>). */
export const NAME_FONT_VARIABLES = [
  pixel, arcade, orbit, cursiva, imperial, terror, rua, neon, gibi, glitch, gotica, manuscrito,
  holo, crt, tubo, caligrafia, pixcrt, brasa, gelo, datilo, aquarela, spray,
  editorial, geo, deco, giz, bolha, estencil, vapor, letreiro,
]
  .map((f) => f.variable)
  .join(' ');
