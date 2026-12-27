import type { Round } from './types.ts';

/** One belt running from wall to wall and back, turning on silver wheels. */
export const round14: Round = {
  name: 'Conveyor',
  background: 1,
  enemy: 'ring',
  rows: [
    '.............',
    '.............',
    '.............',
    'OOOOOOOOOOOOO',
    '............S',
    'CCCCCCCCCCCCC',
    'S............',
    'GGGGGGGGGGGGG',
    '............S',
    'MMMMMMMMMMMMM',
    'S............',
    'YYYYYYYYYYYYY',
  ],
};
