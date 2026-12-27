import type { Round } from './types.ts';

/** Rows of silver behind a gold line that is broken in two places. */
export const round32: Round = {
  name: 'Last Gate',
  background: 3,
  enemy: 'star',
  rows: [
    '.............',
    '.............',
    '.............',
    'SSSSSSSSSSSSS',
    'RRRRRRRRRRRRR',
    'SSSSSSSSSSSSS',
    'OOOOOOOOOOOOO',
    'YYYYYYYYYYYYY',
    '.............',
    '.............',
    'XXXX..X..XXXX',
  ],
};
