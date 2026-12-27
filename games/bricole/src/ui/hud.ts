import { SCREEN_H, TILE } from '../core/config.ts';
import { drawTextAt, drawTextRight } from '../gfx/font.ts';
import { PAL } from '../gfx/palette.ts';
import { drawSprite } from '../gfx/sprite.ts';
import { sprites } from '../gfx/sprites.ts';

export interface HudState {
  score: number;
  highScore: number;
  /** Craft left, not counting the one in play. */
  reserve: number;
}

/** More than this would run into the right wall. */
const MOST_ICONS = 10;

export function drawHud(ctx: CanvasRenderingContext2D, s: HudState): void {
  drawTextAt(ctx, '1UP', 3, 0, PAL.red);
  drawTextAt(ctx, 'HIGH SCORE', 9, 0, PAL.red);
  drawTextRight(ctx, formatScore(s.score), 7 * TILE, TILE, PAL.white);
  drawTextRight(ctx, formatScore(s.highScore), 17 * TILE, TILE, PAL.white);

  const { reserve } = sprites;
  for (let i = 0; i < Math.min(s.reserve, MOST_ICONS); i++) {
    drawSprite(ctx, reserve, 12 + i * (reserve.w + 3), SCREEN_H - reserve.h - 3);
  }
}

/** Arcade convention: scores always show at least two digits ("00"). */
function formatScore(n: number): string {
  return String(n).padStart(2, '0');
}
