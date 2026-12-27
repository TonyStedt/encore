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
import type { Round } from './types.ts';

/** In playing order. Round 1 is first. */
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
];
