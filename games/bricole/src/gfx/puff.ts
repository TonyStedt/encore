import { ENEMY } from '../core/config.ts';
import type { Puff } from '../entities/enemies.ts';
import { PAL } from './palette.ts';

const SPARKS = 10;
const COLORS = [PAL.white, PAL.yellow, PAL.ember, PAL.darkRed];

/** Sparks flying apart and cooling down. */
export function drawPuff(ctx: CanvasRenderingContext2D, { x, y, age }: Puff): void {
  const part = age / ENEMY.puff;
  ctx.fillStyle = COLORS[Math.floor(part * COLORS.length)];
  const size = part < 0.3 ? 3 : part < 0.7 ? 2 : 1;
  for (let i = 0; i < SPARKS; i++) {
    const angle = (i / SPARKS) * 2 * Math.PI + 0.3;
    // Every other spark is slower. All of them slow down on the way.
    const distance = (i % 2 === 0 ? 12 : 7) * Math.sqrt(part) + 1;
    const left = x + Math.cos(angle) * distance - size / 2;
    const top = y + Math.sin(angle) * distance - size / 2;
    ctx.fillRect(Math.floor(left), Math.floor(top), size, size);
  }
}
