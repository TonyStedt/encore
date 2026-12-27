import type { Round } from './types.ts';

/** Every colour but white in the wings, around a silver body. */
export const round15: Round = {
  name: 'Butterfly',
  background: 2,
  enemy: 'beads',
  rows: [
    '.............',
    '.............',
    '.MMM.W.W.MMM.',
    'MMRRM.S.MRRMM',
    'MRYYRMSMRYYRM',
    'MRYBYRSRYBYRM',
    'MMRYYRSRYYRMM',
    '.MMRRRSRRRMM.',
    '...OOOSOOO...',
    '..OGGOSOGGO..',
    '.OGCCGSGCCGO.',
    '.OGCGOSOGCGO.',
    '..OGO.S.OGO..',
    '...O.....O...',
  ],
};
