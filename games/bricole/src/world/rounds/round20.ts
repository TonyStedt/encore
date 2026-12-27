import type { Round } from './types.ts';

/** A checkerboard with gold in every other row. Each column of bricks has a lane of its own. */
export const round20: Round = {
  name: 'Sieve',
  background: 3,
  enemy: 'star',
  rows: [
    '.............',
    '.............',
    '.............',
    'R.R.R.R.R.R.R',
    '.X.X.X.X.X.X.',
    'Y.Y.Y.Y.Y.Y.Y',
    '.X.X.X.X.X.X.',
    'G.G.G.G.G.G.G',
    '.X.X.X.X.X.X.',
    'C.C.C.C.C.C.C',
    '.X.X.X.X.X.X.',
    'B.B.B.B.B.B.B',
  ],
};
