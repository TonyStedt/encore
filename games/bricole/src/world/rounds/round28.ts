import type { Round } from './types.ts';

/** Loose slanting streaks. The last few drops are hard to hit. */
export const round28: Round = {
  name: 'Rain',
  background: 3,
  enemy: 'star',
  rows: [
    '.............',
    '.............',
    '...C....S....',
    '..C....B....W',
    '.C....C....W.',
    '..B..C....S..',
    '.B..C....W...',
    'B....C..B....',
    '....C..B....W',
    '...S..B....W.',
    '..C....B..WW.',
    '.C....B...W..',
    '.....C...S...',
    '..W.C...B...C',
    '.W.C...B...C.',
    'W.........C..',
  ],
};
