import type { Round } from './types.ts';

/** Two towers that mirror each other, with an open lane between them. */
export const round04: Round = {
  name: 'Twin Towers',
  background: 3,
  enemy: 'star',
  rows: [
    '.............',
    '.............',
    '...W.....W...',
    '..WWW...WWW..',
    '.RROOY.YOORR.',
    '.ROOYY.YYOOR.',
    '.OOYYG.GYYOO.',
    '.OYYGG.GGYYO.',
    '.YYGGC.CGGYY.',
    '.YGGCC.CCGGY.',
    '.GGCCB.BCCGG.',
    '.GCCBB.BBCCG.',
    '.CCBBR.RBBCC.',
  ],
};
