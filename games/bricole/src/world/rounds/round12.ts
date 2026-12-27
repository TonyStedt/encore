import type { Round } from './types.ts';

/** Gold ledges at odd heights, with bricks above and below them. */
export const round12: Round = {
  name: 'Pinball',
  background: 3,
  enemy: 'star',
  rows: [
    '.............',
    '.............',
    'RRRR.XXX.GGGG',
    '.............',
    'XXX..OOO..XXX',
    '.....OOO.....',
    'BBB..XXX..BBB',
    'BBB.......BBB',
    '..XX.....XX..',
    '..YY.CCC.YY..',
    '.....CCC.....',
    '.............',
    'MMM.XXXXX.MMM',
    'MMM.......MMM',
    'XX..WWWWW..XX',
  ],
};
