import type { Round } from './types.ts';

/** Slats that are gold at the ends or in the middle, by turns, so the way up goes from side to side. */
export const round03: Round = {
  name: 'Shutters',
  background: 2,
  enemy: 'beads',
  rows: [
    '.............',
    '.............',
    'XXCCCCCCCCCXX',
    '.............',
    'OOOOXXXXXOOOO',
    '.............',
    'XXGGGGGGGGGXX',
    '.............',
    'YYYYXXXXXYYYY',
    '.............',
    'XXBBBBBBBBBXX',
    '.............',
    'RRRRXXXXXRRRR',
  ],
};
