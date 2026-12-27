import type { Round } from './types.ts';

/** Pillars one brick wide with lanes between. Every other one stands on gold. */
export const round06: Round = {
  name: 'Colonnade',
  background: 1,
  enemy: 'ring',
  rows: [
    '.............',
    '.............',
    'S.S.S.S.S.S.S',
    'B.C.G.Y.G.C.B',
    'B.C.G.Y.G.C.B',
    'B.C.G.Y.G.C.B',
    'B.C.G.Y.G.C.B',
    'B.C.G.Y.G.C.B',
    'B.C.G.Y.G.C.B',
    'B.C.G.Y.G.C.B',
    'B.C.G.Y.G.C.B',
    'B.C.G.Y.G.C.B',
    'B.X.G.X.G.X.B',
  ],
};
