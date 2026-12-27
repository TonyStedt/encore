/** The enemies behave alike and differ in looks: a spinning top, a twisted ring, beads, a folding star. */
export const ENEMY_KINDS = ['top', 'ring', 'beads', 'star'] as const;
export type EnemyKind = (typeof ENEMY_KINDS)[number];

export interface Round {
  /** For us only: the game shows just the number. */
  readonly name: string;
  /** Index of the background pattern. */
  readonly background: number;
  readonly enemy: EnemyKind;
  /**
   * The bricks from the top wall down, 13 characters per row, at most 18 rows. The first two are
   * always empty, so that enemies can get in. '.' is empty:
   * W white, O orange, C light blue, G green, R red, B blue, M magenta, Y yellow, S silver, X gold.
   */
  readonly rows: readonly string[];
}
