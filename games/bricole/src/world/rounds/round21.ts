import type { Round } from './types.ts';

/** A silver box around the treasure, with one small way in from above. */
export const round21: Round = {
  name: 'Strongbox',
  background: 0,
  enemy: 'top',
  rows: [
    '.............',
    '.............',
    '.............',
    '.............',
    '..SSSS.SSSS..',
    '..S.......S..',
    '..S.MMMMM.S..',
    '..S.MOOOM.S..',
    '..S.MOYOM.S..',
    '..S.MOOOM.S..',
    '..S.MMMMM.S..',
    '..S.......S..',
    '..SSSSSSSSS..',
  ],
};
