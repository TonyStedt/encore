import type { Round } from './types.ts';

/** Two gold chambers. The only ways in are the soft bricks in their floors. */
export const round29: Round = {
  name: 'Keyholes',
  background: 0,
  enemy: 'top',
  rows: [
    '.............',
    '.............',
    '.............',
    'XXXXXX.XXXXXX',
    'XRRRRX.XBBBBX',
    'XRRRRX.XBBBBX',
    'XOOOOX.XCCCCX',
    'XOOOOX.XCCCCX',
    'XYYYYX.XGGGGX',
    'XYYYYX.XGGGGX',
    'XXMXXX.XXXMXX',
  ],
};
