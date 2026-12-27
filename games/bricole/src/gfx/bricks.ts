import { BRICK, GLINT, SHADOW } from '../core/config.ts';
import { BRICK_KINDS, type Brick, type BrickKind } from '../world/bricks.ts';
import { BRICK_TONES, PAL } from './palette.ts';
import { newCanvas } from './sprite.ts';

/** Pictures of the glint, from the left edge to the right. */
const GLINT_STEPS = 8;
/** Width of the band of light, and how far it leans over the height of a brick. */
const BAND = 5;

const faces = new Map<BrickKind, HTMLCanvasElement>(BRICK_KINDS.map((kind) => [kind, paintFace(kind)]));
const glints = Array.from({ length: GLINT_STEPS }, (_, step) => paintGlint(step));

export function drawBricks(ctx: CanvasRenderingContext2D, bricks: readonly Brick[]): void {
  for (const { kind, x, y, glint } of bricks) {
    ctx.drawImage(faces.get(kind)!, x, y);
    if (glint === 0 || glint > GLINT.frames) continue;
    const step = Math.floor(((GLINT.frames - glint) * GLINT_STEPS) / GLINT.frames);
    ctx.drawImage(glints[step], x, y);
  }
}

export function drawBrickShadows(layer: CanvasRenderingContext2D, bricks: readonly Brick[]): void {
  for (const { x, y } of bricks) layer.fillRect(x + SHADOW, y + SHADOW, BRICK.w, BRICK.h);
}

/** Lit along the top and left, dark along the bottom and right, with a black gap to the next brick. */
function paintFace(kind: BrickKind): HTMLCanvasElement {
  const { canvas, ctx } = newCanvas(BRICK.w, BRICK.h);
  const { light, face, dark } = BRICK_TONES[kind];
  const w = BRICK.w - 1;
  const h = BRICK.h - 1;
  const fill = (color: string, x: number, y: number, width: number, height: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
  fill(PAL.black, 0, 0, BRICK.w, BRICK.h);
  fill(dark, 0, 0, w, h);
  fill(light, 0, 0, w - 1, h - 1);
  fill(face, 1, 1, w - 2, h - 2);
  return canvas;
}

function paintGlint(step: number): HTMLCanvasElement {
  const { canvas, ctx } = newCanvas(BRICK.w, BRICK.h);
  ctx.fillStyle = PAL.white;
  const h = BRICK.h - 1;
  // From just inside the left edge to just inside the right one.
  const start = Math.round((step * (BRICK.w + h)) / (GLINT_STEPS - 1)) - BAND;
  for (let y = 0; y < h; y++) {
    const from = Math.max(0, start - y);
    const to = Math.min(BRICK.w - 1, start - y + BAND);
    if (to > from) ctx.fillRect(from, y, to - from, 1);
  }
  return canvas;
}
