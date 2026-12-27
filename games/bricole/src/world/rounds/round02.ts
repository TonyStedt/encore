import type { Round } from './types.ts';

/** Steps down to the right, striped along the slope, on a floor of silver with one soft spot. */
export const round02: Round = {
  name: 'Staircase',
  background: 1,
  enemy: 'ring',
  rows: [
    '.............',
    '.............',
    'G............',
    'CG...........',
    'BCG..........',
    'MBCG.........',
    'RMBCG........',
    'ORMBCG.......',
    'YORMBCG......',
    'WYORMBCG.....',
    'GWYORMBCG....',
    'CGWYORMBCG...',
    'BCGWYORMBCG..',
    'MBCGWYORMBCG.',
    'SSSSSSSSSSSSM',
  ],
};
