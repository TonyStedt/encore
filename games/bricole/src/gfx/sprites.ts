import { CRAFT } from '../core/config.ts';
import { PAL } from './palette.ts';
import { buildSprite, mirrored, type Sprite } from './sprite.ts';

/** Left half: the red end (6), its collar (2) and the hull (8). */
const PLAIN = [
  '..22226.55555555',
  '.211116544444444',
  '2113116433333333',
  '2133116444444444',
  '2111116544447777',
  '2111126555557777',
  '.211226655555555',
  '..22226.66666666',
];

/** The guns on their way out, then ready. */
const GUNS_HALF = [
  '..22226.........',
  '.211116544455555',
  '2113116543455555',
  '2133116543433333',
  '2111116544444444',
  '2111126555557777',
  '.211226655557777',
  '..22226.66666666',
];
const GUNS_OUT = ['..22226.363.....', '.21111654345....', ...GUNS_HALF.slice(2)];

/** Left half of the plain craft with `extra` px more hull. */
const stretched = (extra: number) => PLAIN.map((half) => half.slice(0, 9) + half[8].repeat(extra) + half.slice(9));

const craft = (glow: string, halves: readonly string[]) =>
  buildSprite({
    rows: mirrored(halves),
    colors: [glow, PAL.darkRed, PAL.white, PAL.silver, PAL.grey, PAL.steel, PAL.cyan],
  });

const GLOWS = [PAL.red, PAL.ember];
const WIDTHS = (CRAFT.wide - CRAFT.w) / CRAFT.widthStep + 1;
/** Every shape, each with the glows that its red ends pulse through. */
const byWidth = Array.from({ length: WIDTHS }, (_, i) =>
  GLOWS.map((glow) => craft(glow, stretched((i * CRAFT.widthStep) / 2))),
);
const byGuns = [PLAIN, GUNS_HALF, GUNS_OUT].map((halves) => GLOWS.map((glow) => craft(glow, halves)));

export function craftSprite({ w, guns }: { w: number; guns: number }, frame: number): Sprite {
  const shape = w > CRAFT.w ? byWidth[(w - CRAFT.w) / CRAFT.widthStep] : byGuns[guns];
  return shape[Math.floor(frame / 16) % GLOWS.length];
}

export const sprites = {
  ball: buildSprite({
    rows: ['.112.', '11122', '11222', '12223', '.223.'],
    colors: [PAL.white, PAL.cyan, PAL.grey],
  }),
  beam: buildSprite({
    rows: ['.1.', '121', '121', '121', '323', '323', '.3.'],
    colors: [PAL.yellow, PAL.white, PAL.red],
  }),
  reserve: buildSprite({
    rows: mirrored(['.1133333', '11122222', '.1144444']),
    colors: [PAL.red, PAL.white, PAL.silver, PAL.steel],
  }),
};
