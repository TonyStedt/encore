import { PAL } from './palette.ts';
import { newCanvas } from './sprite.ts';

/** The AURORE, seen from the side, flying right. */
export const AURORE = { w: 128, h: 40 } as const;

type Knots = readonly (readonly [number, number])[];
/** Upper and lower edge of the hull along its length. */
const UPPER: Knots = [[0, 15], [10, 13], [40, 12], [48, 6], [66, 5], [74, 12], [100, 14], [127, 21]];
const LOWER: Knots = [[0, 27], [14, 30], [44, 31], [56, 35], [80, 34], [92, 29], [127, 22]];
const STONE = [PAL.white, PAL.silver, PAL.silver, PAL.grey, PAL.grey, PAL.steel, PAL.iron];
const TILE = 8;

const ship = paint();

/** `apart` goes from 1, scattered over the sky, to 0, whole. */
export function drawAurore(ctx: CanvasRenderingContext2D, x: number, y: number, apart: number): void {
  for (let row = 0; row < AURORE.h / TILE; row++) {
    for (let column = 0; column < AURORE.w / TILE; column++) {
      const dx = (column + 0.5) * TILE - AURORE.w / 2;
      const dy = (row + 0.5) * TILE - AURORE.h / 2;
      // Pieces farther out in the explosion come home later, and each on its own path.
      const swirl = ((column * 7 + row * 13) % 9) - 4;
      const left = x + column * TILE + (dx * 1.6 + swirl * 9) * apart;
      const top = y + row * TILE + (dy * 5 + swirl * 14) * apart;
      ctx.drawImage(ship, column * TILE, row * TILE, TILE, TILE, Math.floor(left), Math.floor(top), TILE, TILE);
    }
  }
}

function height(knots: Knots, x: number): number {
  const i = Math.max(1, knots.findIndex(([k]) => k >= x));
  const [x0, y0] = knots[i - 1];
  const [x1, y1] = knots[i];
  return Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
}

function paint(): HTMLCanvasElement {
  const { canvas, ctx } = newCanvas(AURORE.w, AURORE.h);
  const dot = (color: string, x: number, y: number, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  for (let x = 0; x < AURORE.w; x++) {
    const top = height(UPPER, x);
    const bottom = height(LOWER, x);
    for (let y = top; y <= bottom; y++) {
      const tone = Math.min(STONE.length - 1, Math.floor(((y - top) / (bottom - top + 1)) * STONE.length));
      // Seams between the plates.
      const seam = x % 16 === 0 && y > top + 1;
      dot(seam ? PAL.steel : STONE[tone], x, y);
    }
  }
  // Windows in two rows, the bridge, and a red line along the side.
  for (let x = 18; x < 112; x += 4) dot(PAL.cyan, x, 20, 2, 1);
  for (let x = 28; x < 92; x += 4) dot(PAL.yellow, x, 25, 2, 1);
  dot(PAL.iron, 52, 8, 15, 3);
  dot(PAL.cyan, 53, 9, 13, 1);
  dot(PAL.red, 8, 22, 104, 1);
  // Engines.
  for (const y of [16, 21, 26]) {
    dot(PAL.iron, 0, y - 1, 5, 4);
    dot(PAL.ember, 0, y, 3, 2);
    dot(PAL.yellow, 0, y, 1, 2);
  }
  return canvas;
}
