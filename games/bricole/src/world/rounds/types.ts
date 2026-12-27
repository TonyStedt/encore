export interface Round {
  /** For us only: the game shows just the number. */
  readonly name: string;
  /** Index of the background pattern. */
  readonly background: number;
  /**
   * The bricks from the top wall down, 13 characters per row, at most 18 rows. '.' is empty:
   * W white, O orange, C light blue, G green, R red, B blue, M magenta, Y yellow, S silver, X gold.
   */
  readonly rows: readonly string[];
}
