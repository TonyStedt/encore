/**
 * Sprites are defined in code as rows of characters: '.' is transparent, and
 * '1' to '7' are colours[0] to colours[6]. At most 7 colours + transparent.
 */
export interface SpriteDef {
  rows: readonly string[];
  colors: readonly string[];
}

export interface Sprite {
  readonly w: number;
  readonly h: number;
  readonly image: HTMLCanvasElement;
  /** The same shape in black, for its shadow. */
  readonly shadow: HTMLCanvasElement;
}

const MAX_COLORS = 7;

export function buildSprite({ rows, colors }: SpriteDef): Sprite {
  if (colors.length > MAX_COLORS) throw new Error(`Sprite has ${colors.length} colours`);
  const w = rows[0].length;
  const h = rows.length;
  const image = newCanvas(w, h);
  const shadow = newCanvas(w, h);
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`Sprite row ${y} is ${row.length} wide, expected ${w}`);
    for (let x = 0; x < w; x++) {
      if (row[x] === '.') continue;
      const color = colors[Number(row[x]) - 1];
      if (!color) throw new Error(`Sprite uses colour '${row[x]}' which is not defined`);
      image.ctx.fillStyle = color;
      image.ctx.fillRect(x, y, 1, 1);
      shadow.ctx.fillRect(x, y, 1, 1);
    }
  });
  return { w, h, image: image.canvas, shadow: shadow.canvas };
}

export function drawSprite(ctx: CanvasRenderingContext2D, sprite: Sprite, x: number, y: number): void {
  ctx.drawImage(sprite.image, Math.floor(x), Math.floor(y));
}

/** Rows that are the mirror image of themselves, from their left halves. */
export function mirrored(halves: readonly string[]): string[] {
  return halves.map((half) => half + [...half].reverse().join(''));
}

/** A transparent canvas to paint something on once. Its context starts out black. */
export function newCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D not supported');
  return { canvas, ctx };
}
