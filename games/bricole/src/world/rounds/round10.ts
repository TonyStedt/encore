import type { Round } from './types.ts';

/** A diamond above a gold floor. The only way in is at the right wall. */
export const round10: Round = {
  name: 'Sealed Diamond',
  background: 1,
  enemy: 'ring',
  rows: [
    '.............',
    '.............',
    '.............',
    '.....B.......',
    '....BMB......',
    '...BMRMB.....',
    '..BMRYRMB....',
    '.BMRYSYRMB...',
    '..BMRYRMB....',
    '...BMRMB.....',
    '....BMB......',
    '.....B.......',
    '..........X..',
    'XXXXXXXXXXX..',
  ],
};
