import { CAPSULE } from '../core/config.ts';
import { CAPSULE_KINDS, type CapsuleKind } from '../entities/capsules.ts';
import { BRICK_TONES, type BrickTones, PAL } from './palette.ts';
import { buildSprite, type Sprite } from './sprite.ts';

const TONES: Record<CapsuleKind, BrickTones> = {
  S: BRICK_TONES.O,
  C: BRICK_TONES.G,
  E: BRICK_TONES.B,
  D: BRICK_TONES.C,
  L: BRICK_TONES.R,
  B: BRICK_TONES.M,
  // Darker than a silver brick, or the white letter wouldn't show.
  P: { light: PAL.silver, face: PAL.steel, dark: PAL.iron },
};

/** 6x5, so that the whole letter shows when it faces the player. */
const LETTERS: Record<CapsuleKind, readonly string[]> = {
  S: ['.#####', '##....', '.####.', '....##', '#####.'],
  C: ['.#####', '##....', '##....', '##....', '.#####'],
  E: ['######', '##....', '#####.', '##....', '######'],
  D: ['#####.', '##..##', '##..##', '##..##', '#####.'],
  L: ['##....', '##....', '##....', '##....', '######'],
  B: ['#####.', '##..##', '#####.', '##..##', '#####.'],
  P: ['#####.', '##..##', '#####.', '##....', '##....'],
};

/** Lit from above: 1 light, 2 face, 3 dark. */
const BODY = [
  '..111111111111..',
  '.11111111111111.',
  '1222222222222223',
  '2222222222222223',
  '2222222222222223',
  '.33333333333333.',
  '..333333333333..',
];
const LETTER_X = 5;
/** Rows once around the cylinder. The letter is on one side of it. */
const AROUND = 12;
const FRAMES = AROUND;

const rolls = new Map(CAPSULE_KINDS.map((kind) => [kind, roll(kind)]));

export function capsuleSprite(kind: CapsuleKind, age: number): Sprite {
  return rolls.get(kind)![Math.floor(age / CAPSULE.rollEvery) % FRAMES];
}

/** The capsule turning towards the player: the letter comes in at the top and leaves at the bottom. */
function roll(kind: CapsuleKind): Sprite[] {
  const { light, face, dark } = TONES[kind];
  return Array.from({ length: FRAMES }, (_, frame) => {
    const rows = BODY.map((row, y) => {
      // Starts out facing the player, in rows 1 to 5.
      const letterRow = LETTERS[kind][(y - 1 - frame + 2 * AROUND) % AROUND];
      if (!letterRow) return row;
      return [...row].map((tone, x) => (letterRow[x - LETTER_X] === '#' ? '4' : tone)).join('');
    });
    return buildSprite({ rows, colors: [light, face, dark, PAL.white] });
  });
}
