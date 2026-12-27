import type { BrickKind } from '../world/bricks.ts';

/** Every score value in the game. All are multiples of 10. */
export const SCORES = {
  /** Silver scores this times the round number. Gold never breaks. */
  bricks: { W: 50, O: 60, C: 70, G: 80, R: 90, B: 100, M: 110, Y: 120, S: 50, X: 0 },
  enemy: 100,
  /** Each hit on the boss. */
  boss: 1000,
  /** Each one caught. */
  capsule: 1000,
  /** Leaving through the exit. The bricks left behind score nothing. */
  exit: 10_000,
} as const satisfies { bricks: Record<BrickKind, number>; enemy: number; boss: number; capsule: number; exit: number };

const EXTRA_CRAFT = { first: 20_000, every: 60_000 } as const;

export function brickScore(kind: BrickKind, round: number): number {
  return SCORES.bricks[kind] * (kind === 'S' ? round : 1);
}

/** The score that earns the next extra craft, when `earned` have been given: 20,000, 60,000, 120,000... */
export function extraCraftAt(earned: number): number {
  return earned === 0 ? EXTRA_CRAFT.first : EXTRA_CRAFT.every * earned;
}
