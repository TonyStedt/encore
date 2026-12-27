import { BRICK_TONES, PAL } from './palette.ts';
import { newCanvas } from './sprite.ts';

/** The name, built from small bricks, with one colour per row like a wall in the game. */
const LETTERS: readonly (readonly string[])[] = [
  ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
];
const ROWS = ['S', 'M', 'R', 'O', 'Y', 'G', 'C'] as const;
const CELL = { w: 5, h: 6 };
const GAP = 4;
const SHADOW = 2;
const STEP = 5 * CELL.w + GAP;

export const LOGO = { w: LETTERS.length * STEP - GAP + SHADOW, h: ROWS.length * CELL.h + SHADOW } as const;

const logo = paint();

export function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.drawImage(logo, x, y);
}

function paint(): HTMLCanvasElement {
  const { canvas, ctx } = newCanvas(LOGO.w, LOGO.h);
  const cells = LETTERS.flatMap((rows, i) =>
    rows.flatMap((row, r) => [...row].flatMap((cell, c) => (cell === '#' ? [{ x: i * STEP + c * CELL.w, r }] : []))),
  );
  ctx.fillStyle = PAL.iron;
  for (const { x, r } of cells) ctx.fillRect(x + SHADOW, r * CELL.h + SHADOW, CELL.w, CELL.h);
  for (const { x, r } of cells) {
    const { light, face, dark } = BRICK_TONES[ROWS[r]];
    ctx.fillStyle = dark;
    ctx.fillRect(x, r * CELL.h, CELL.w, CELL.h);
    ctx.fillStyle = light;
    ctx.fillRect(x, r * CELL.h, CELL.w - 1, CELL.h - 1);
    ctx.fillStyle = face;
    ctx.fillRect(x + 1, r * CELL.h + 1, CELL.w - 2, CELL.h - 2);
  }
  return canvas;
}
