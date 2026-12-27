import type { Round } from './types.ts';

/** Gold teeth in front of full rows. The ball has to go up between them. */
export const round25: Round = {
  name: 'Portcullis',
  background: 0,
  enemy: 'top',
  rows: [
    '.............',
    '.............',
    '.............',
    'MMMMMMMMMMMMM',
    'RRRRRRRRRRRRR',
    'YYYYYYYYYYYYY',
    'GGGGGGGGGGGGG',
    'BBBBBBBBBBBBB',
    '.............',
    'X.X.X.X.X.X.X',
    'X.X.X.X.X.X.X',
    'X.X.X.X.X.X.X',
  ],
};
