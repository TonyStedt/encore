import { Rng } from '@encore/shared/rng';
import { SCREEN_H, SCREEN_W } from '../core/config.ts';
import { PAL } from './palette.ts';

const rng = new Rng(33);
const STARS = Array.from({ length: 70 }, () => ({ x: rng.next() * SCREEN_W, y: rng.next() * SCREEN_H, depth: rng.range(1, 3) }));
const COLORS = [PAL.steel, PAL.grey, PAL.white];

/** A black sky with stars that have moved left for `drift` frames. The near ones move faster. */
export function drawStars(ctx: CanvasRenderingContext2D, drift: number): void {
  ctx.fillStyle = PAL.black;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  for (const { x, y, depth } of STARS) {
    ctx.fillStyle = COLORS[depth - 1];
    ctx.fillRect(wrap(Math.floor(x - drift * depth * 0.25), SCREEN_W), Math.floor(y), 1, 1);
  }
}

function wrap(n: number, size: number): number {
  return ((n % size) + size) % size;
}
