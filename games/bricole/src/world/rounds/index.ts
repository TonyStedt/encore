import { round01 } from './round01.ts';
import { round02 } from './round02.ts';
import { round03 } from './round03.ts';
import { round04 } from './round04.ts';
import { round05 } from './round05.ts';
import { round06 } from './round06.ts';
import { round07 } from './round07.ts';
import { round08 } from './round08.ts';
import { round09 } from './round09.ts';
import { round10 } from './round10.ts';
import { round11 } from './round11.ts';
import { round12 } from './round12.ts';
import { round13 } from './round13.ts';
import { round14 } from './round14.ts';
import { round15 } from './round15.ts';
import { round16 } from './round16.ts';
import { round17 } from './round17.ts';
import { round18 } from './round18.ts';
import { round19 } from './round19.ts';
import { round20 } from './round20.ts';
import { round21 } from './round21.ts';
import { round22 } from './round22.ts';
import { round23 } from './round23.ts';
import { round24 } from './round24.ts';
import { round25 } from './round25.ts';
import { round26 } from './round26.ts';
import { round27 } from './round27.ts';
import { round28 } from './round28.ts';
import { round29 } from './round29.ts';
import { round30 } from './round30.ts';
import { round31 } from './round31.ts';
import { round32 } from './round32.ts';
import type { Round } from './types.ts';

/** In playing order. Round 1 is first. The boss comes after the last one. */
export const ROUNDS: readonly Round[] = [
  round01,
  round02,
  round03,
  round04,
  round05,
  round06,
  round07,
  round08,
  round09,
  round10,
  round11,
  round12,
  round13,
  round14,
  round15,
  round16,
  round17,
  round18,
  round19,
  round20,
  round21,
  round22,
  round23,
  round24,
  round25,
  round26,
  round27,
  round28,
  round29,
  round30,
  round31,
  round32,
];

export const BOSS_ROUND = ROUNDS.length + 1;

/** LE MASQUE stands where the bricks would be, and no enemies come. */
export const bossRound: Round = { name: 'Le Masque', background: 0, enemy: 'top', rows: [] };
