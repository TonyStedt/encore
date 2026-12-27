import { PAUSES } from '../core/config.ts';
import type { Sprite } from './sprite.ts';

const PIECE = 4;
const GRAVITY = 0.05;
/** How fast each piece is thrown up, px per frame, repeating along the craft. */
const THROWN = [1.1, 1.9, 1.4, 2.2, 1.6];

/** The craft in pieces, `age` frames after it was lost: thrown apart, falling, and flickering out. */
export function drawWreck(ctx: CanvasRenderingContext2D, craft: Sprite, x: number, y: number, age: number): void {
  const fading = age > PAUSES.wreck / 2;
  const pieces = craft.w / PIECE;
  for (let i = 0; i < pieces; i++) {
    if (fading && (age + i) % 4 < 2) continue;
    const drift = (i - (pieces - 1) / 2) * 0.3 * age;
    const fall = GRAVITY * age * age - THROWN[i % THROWN.length] * age;
    const left = Math.floor(x + i * PIECE + drift);
    ctx.drawImage(craft.image, i * PIECE, 0, PIECE, craft.h, left, Math.floor(y + fall), PIECE, craft.h);
  }
}
