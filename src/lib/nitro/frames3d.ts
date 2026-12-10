import type { FrameItem } from './catalog';

/**
 * Molduras ilustradas remodeladas em 3D no Blender (scripts/nitro-blender/frame3d).
 * Cada nome aponta para public/nitro/frames3d/<nome>-{still,128,256}.webp, que
 * substitui o anel, o bichinho em SVG, o ornamento e as partículas CSS.
 */
const MODEL3D = new Set([
  'capivara', 'panda', 'cat-ribbon', 'bunny-daisy', 'fox-shrine', 'shiba-nap', 'bear-honey', 'frog-king',
  'owl-reader', 'octopus-hug', 'penguin-scarf', 'axolotl', 'sleepy-bee', 'duckling-hat', 'depresso',
  'mana-preta', 'amethyst-choker', 'batgirl', 'angry-fists', 'arcade-fighter', 'floral-harmony', 'yellow-card',
  'finger-heart', 'stained-glass', 'polaroid', 'origami', 'treasure-map', 'cassette', 'lily',
  'chita', 'azulejo', 'arara', 'ipe', 'bonfim', 'volpi', 'ninja', 'carnaval',
]);

const BY_ID: Record<string, string> = {
  'frame-xmas-wreath': 'xmas-wreath',
  'frame-crystal-tiara': 'crystal-tiara',
  'frame-jaguar': 'jaguar',
  'frame-tier-0': 'tier-0',
};

/** Nome do modelo 3D da moldura, ou null se ela continua em CSS/SVG/efeito. */
export function frameModel3d(frame: FrameItem): string | null {
  if (BY_ID[frame.id]) return BY_ID[frame.id];
  if (!frame.fx && frame.critter && MODEL3D.has(frame.critter)) return frame.critter;
  return null;
}
