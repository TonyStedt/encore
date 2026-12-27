import { BRICK, FIELD, GLINT } from '../core/config.ts';

/** The letters used in the round layouts. */
export const BRICK_KINDS = ['W', 'O', 'C', 'G', 'R', 'B', 'M', 'Y', 'S', 'X'] as const;
export type BrickKind = (typeof BRICK_KINDS)[number];

export interface Brick {
  readonly kind: BrickKind;
  /** Top-left corner. */
  readonly x: number;
  readonly y: number;
  /** Hits left before it breaks. Infinite for gold. */
  hits: number;
  /** Frames left of the glint. Above GLINT.frames, it has yet to start. */
  glint: number;
}

export type Strike = 'missed' | 'hit' | 'broke';

/** What the ball can bounce off: the bricks, or the boss. */
export interface Obstacle {
  /** Hit whatever something with its top-left corner at (x, y) would overlap. */
  strike(x: number, y: number, w: number, h?: number): Strike;
}

/** Silver takes 2 hits, and one more for every eight rounds. */
export function silverHits(round: number): number {
  return 2 + Math.floor((round - 1) / 8);
}

/** The bricks of one round. */
export class Bricks implements Obstacle {
  private readonly cells: (Brick | null)[][];
  private readonly onHit: (brick: Brick, broke: boolean) => void;

  constructor(rows: readonly string[], round: number, onHit: (brick: Brick, broke: boolean) => void = () => {}) {
    this.onHit = onHit;
    if (rows.length > BRICK.rows) throw new Error(`Layout has ${rows.length} rows, at most ${BRICK.rows} fit`);
    this.cells = rows.map((row, r) => {
      if (row.length !== BRICK.columns) throw new Error(`Row ${r} has ${row.length} cells, expected ${BRICK.columns}`);
      return [...row].map((letter, c) => (letter === '.' ? null : newBrick(letter, c, r, round)));
    });
  }

  /** Every brick still standing, row by row. */
  get standing(): Brick[] {
    return this.cells.flat().filter((brick) => brick !== null);
  }

  /** Only gold is left. */
  get cleared(): boolean {
    return this.standing.every((brick) => brick.kind === 'X');
  }

  /** Lower edge of the lowest brick. */
  get bottom(): number {
    return Math.max(FIELD.top, ...this.standing.map((brick) => brick.y + BRICK.h));
  }

  update(): void {
    for (const brick of this.standing) if (brick.glint > 0) brick.glint--;
  }

  /** Whether something with its top-left corner at (x, y) would overlap a brick. */
  blocks(x: number, y: number, w: number, h: number = w): boolean {
    return this.under(x, y, w, h).length > 0;
  }

  /** Hit every brick that something with its top-left corner at (x, y) would overlap. */
  strike(x: number, y: number, w: number, h: number = w): Strike {
    let result: Strike = 'missed';
    for (const [r, c] of this.under(x, y, w, h)) {
      if (this.hit(this.cells[r][c]!, r, c)) result = 'broke';
      else if (result === 'missed') result = 'hit';
    }
    return result;
  }

  /** Rows and columns of the bricks that a rectangle overlaps. */
  private under(x: number, y: number, w: number, h: number): [number, number][] {
    const firstColumn = Math.floor((x - FIELD.left) / BRICK.w);
    const lastColumn = Math.ceil((x + w - FIELD.left) / BRICK.w) - 1;
    const firstRow = Math.floor((y - FIELD.top) / BRICK.h);
    const lastRow = Math.ceil((y + h - FIELD.top) / BRICK.h) - 1;
    const found: [number, number][] = [];
    for (let r = firstRow; r <= lastRow; r++) {
      for (let c = firstColumn; c <= lastColumn; c++) if (this.cells[r]?.[c]) found.push([r, c]);
    }
    return found;
  }

  /** Returns whether it broke. */
  private hit(brick: Brick, r: number, c: number): boolean {
    brick.hits--;
    if (brick.hits > 0) {
      brick.glint = GLINT.frames;
      this.onHit(brick, false);
      return false;
    }
    this.cells[r][c] = null;
    this.onHit(brick, true);
    return true;
  }
}

function newBrick(letter: string, column: number, row: number, round: number): Brick {
  const kind = BRICK_KINDS.find((k) => k === letter);
  if (!kind) throw new Error(`Unknown brick '${letter}' in row ${row}`);
  const metal = kind === 'S' || kind === 'X';
  return {
    kind,
    x: FIELD.left + column * BRICK.w,
    y: FIELD.top + row * BRICK.h,
    hits: kind === 'X' ? Infinity : kind === 'S' ? silverHits(round) : 1,
    // At the start of a round, a glint sweeps across the metal from the left.
    glint: metal ? GLINT.frames + column * GLINT.sweep : 0,
  };
}
