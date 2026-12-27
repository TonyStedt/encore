import type { Round } from './types.ts';

/** Four roofs above each other, one of them in silver. */
export const round16: Round = {
  name: 'Rooftops',
  background: 3,
  enemy: 'star',
  rows: [
    '.............',
    '.............',
    '......R......',
    '....RR.RR....',
    '..RR.....RR..',
    'RR....S....RR',
    '....SS.SS....',
    '..SS.....SS..',
    'SS....O....SS',
    '....OO.OO....',
    '..OO.....OO..',
    'OO....Y....OO',
    '....YY.YY....',
    '..YY.....YY..',
    'YY.........YY',
  ],
};
