import { EXIT, FIELD, HATCHES, SCREEN_H, SCREEN_W, SHADOW, WALL } from '../core/config.ts';
import { paintBackground } from './background.ts';
import { PAL } from './palette.ts';
import { newCanvas, type Sprite } from './sprite.ts';

/** Across a pipe, from its lit edge to its dark one. */
const PIPE = [PAL.steel, PAL.silver, PAL.white, PAL.silver, PAL.grey, PAL.grey, PAL.steel, PAL.iron];
const TOP = FIELD.top - WALL;
const JOINT_EVERY = 48;
const SHADOW_ALPHA = 0.5;

/** The playfield's picture: background and walls, painted once per background. */
export class Field {
  private background = 0;
  private ground = paintGround(0);
  private readonly walls = paintWalls();
  private readonly shadows = newCanvas(SCREEN_W, SCREEN_H);

  setBackground(index: number): void {
    if (index === this.background) return;
    this.background = index;
    this.ground = paintGround(index);
  }

  /**
   * Draw the ground and the shadows on it. `cast` paints them, in black, on a layer of their own, so
   * that it gets no darker where two of them overlap. The walls come next, then everything else.
   */
  drawGround(ctx: CanvasRenderingContext2D, cast: (layer: CanvasRenderingContext2D) => void): void {
    ctx.drawImage(this.ground, 0, 0);
    const layer = this.shadows.ctx;
    layer.clearRect(0, 0, SCREEN_W, SCREEN_H);
    layer.fillStyle = PAL.black;
    // The left and top walls.
    layer.fillRect(FIELD.left, FIELD.top, FIELD.right - FIELD.left, SHADOW);
    layer.fillRect(FIELD.left, FIELD.top, SHADOW, FIELD.bottom - FIELD.top);
    cast(layer);
    ctx.globalAlpha = SHADOW_ALPHA;
    ctx.drawImage(this.shadows.canvas, 0, 0);
    ctx.globalAlpha = 1;
  }

  drawWalls(ctx: CanvasRenderingContext2D): void {
    ctx.drawImage(this.walls, 0, 0);
  }
}

/** A hatch on its way open: the doors slide back from the middle. `frames` is as in `Enemies.hatches`. */
export function drawHatch(ctx: CanvasRenderingContext2D, hatch: number, frames: number): void {
  const x = HATCHES.xs[hatch];
  const half = Math.round(((HATCHES.w / 2 - 2) * frames) / HATCHES.opening);
  ctx.fillStyle = PAL.black;
  ctx.fillRect(x + HATCHES.w / 2 - half, TOP, 2 * half, WALL);
}

/** For drawing what comes out of a hatch: hidden above the wall. */
export function belowHatches(ctx: CanvasRenderingContext2D, draw: () => void): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, TOP, SCREEN_W, SCREEN_H - TOP);
  ctx.clip();
  draw();
  ctx.restore();
}

/** The open exit: the wall draws apart, and light runs through the gap. */
export function drawExit(ctx: CanvasRenderingContext2D, frames: number): void {
  const half = Math.round((Math.min(frames / EXIT.opening, 1) * EXIT.h) / 2);
  const middle = EXIT.y + EXIT.h / 2;
  ctx.fillStyle = PAL.black;
  ctx.fillRect(FIELD.right, middle - half, WALL, 2 * half);
  for (let y = middle - half; y < middle + half; y++) {
    const band = (y + Math.floor(frames / 2)) % 6;
    if (band > 2) continue;
    ctx.fillStyle = band === 1 ? PAL.white : PAL.cyan;
    // The light comes from the far side, and flickers.
    const reach = 3 + ((y * 5 + Math.floor(frames / 3)) % 5);
    ctx.fillRect(FIELD.right + WALL - reach, y, reach, 1);
  }
}

export function drawShadow(layer: CanvasRenderingContext2D, sprite: Sprite, x: number, y: number): void {
  layer.drawImage(sprite.shadow, Math.floor(x) + SHADOW, Math.floor(y) + SHADOW);
}

function paintGround(background: number): HTMLCanvasElement {
  const { canvas, ctx } = newCanvas(SCREEN_W, SCREEN_H);
  paintBackground(ctx, background);
  return canvas;
}

function paintWalls(): HTMLCanvasElement {
  const { canvas, ctx } = newCanvas(SCREEN_W, SCREEN_H);
  const dot = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  /** A band around a pipe, `size` long: a dark ring with a bright edge. */
  const ring = (upright: boolean, x: number, y: number, size: number) => {
    for (let i = 0; i < WALL; i++) {
      const color = i < 2 ? PAL.grey : i < 5 ? PAL.steel : PAL.iron;
      if (upright) dot(color, x + i, y, 1, size);
      else dot(color, x, y + i, size, 1);
    }
    if (upright) dot(PAL.silver, x + 1, y, WALL - 3, 1);
    else dot(PAL.silver, x, y + 1, 1, WALL - 3);
  };

  // Mitred corners: the top pipe's stripes turn down into the sides.
  PIPE.forEach((color, i) => {
    dot(color, i, TOP + i, SCREEN_W - 2 * i, 1);
    dot(color, i, TOP + i, 1, SCREEN_H);
  });
  PIPE.forEach((color, i) => dot(color, FIELD.right + i, TOP + WALL - 1 - i, 1, SCREEN_H));

  for (let y = TOP + JOINT_EVERY; y < EXIT.y - 8; y += JOINT_EVERY) {
    ring(true, 0, y, 4);
    ring(true, FIELD.right, y, 4);
  }

  for (const x of HATCHES.xs) {
    dot(PAL.iron, x, TOP, HATCHES.w, WALL);
    // Two doors that meet in the middle.
    dot(PAL.steel, x + 2, TOP + 2, HATCHES.w / 2 - 3, WALL - 4);
    dot(PAL.steel, x + HATCHES.w / 2 + 1, TOP + 2, HATCHES.w / 2 - 3, WALL - 4);
    ring(false, x - 3, TOP, 3);
    ring(false, x + HATCHES.w, TOP, 3);
  }

  ring(true, FIELD.right, EXIT.y - 4, 4);
  ring(true, FIELD.right, EXIT.y + EXIT.h, 4);
  return canvas;
}
