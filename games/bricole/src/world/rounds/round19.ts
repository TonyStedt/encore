import type { Round } from './types.ts';

/** A solid target with gold corners. */
export const round19: Round = {
  name: 'Checkpoint',
  background: 2,
  enemy: 'beads',
  rows: [
    '.............',
    '.............',
    '.............',
    '.............',
    '.XXRRRRRRRXX.',
    '.XWWWWWWWWWX.',
    '.RWBBBBBBBWR.',
    '.RWBWWWWWBWR.',
    '.RWBWYYYWBWR.',
    '.RWBWWWWWBWR.',
    '.RWBBBBBBBWR.',
    '.XWWWWWWWWWX.',
    '.XXRRRRRRRXX.',
  ],
};
