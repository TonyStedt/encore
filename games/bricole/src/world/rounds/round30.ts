import type { Round } from './types.ts';

/** One steep band from wall to wall, turning on silver. */
export const round30: Round = {
  name: 'Zigzag',
  background: 1,
  enemy: 'ring',
  rows: [
    '.............',
    '.............',
    'GGG..........',
    '..GGG........',
    '....GGG......',
    '......GGG....',
    '........GGG..',
    '..........SSS',
    '........OOO..',
    '......OOO....',
    '....OOO......',
    '..OOO........',
    'SSS..........',
    '..MMM........',
    '....MMM......',
    '......MMM....',
  ],
};
