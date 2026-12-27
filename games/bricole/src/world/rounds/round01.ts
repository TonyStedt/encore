import type { Round } from './types.ts';

/** Six full rows, silver on top. The empty rows above are where the ball gets to run loose. */
export const round01: Round = {
  name: 'Overture',
  background: 0,
  enemy: 'top',
  rows: [
    '.............',
    '.............',
    '.............',
    '.............',
    'SSSSSSSSSSSSS',
    'MMMMMMMMMMMMM',
    'RRRRRRRRRRRRR',
    'OOOOOOOOOOOOO',
    'YYYYYYYYYYYYY',
    'GGGGGGGGGGGGG',
  ],
};
