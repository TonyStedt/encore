import type { Round } from './types.ts';

/** Square frames inside each other. The outer and inner ones are silver. */
export const round11: Round = {
  name: 'Frames',
  background: 2,
  enemy: 'beads',
  rows: [
    '.............',
    '.............',
    '.SSSSSSSSSSS.',
    '.S.........S.',
    '.S.CCCCCCC.S.',
    '.S.C.....C.S.',
    '.S.C.SSS.C.S.',
    '.S.C.SYS.C.S.',
    '.S.C.SSS.C.S.',
    '.S.C.....C.S.',
    '.S.CCCCCCC.S.',
    '.S.........S.',
    '.SSSSSSSSSSS.',
  ],
};
