import { SCREEN_H, TILE } from '../core/config.ts';
import { drawTextAt, drawTextRight } from '../gfx/font.ts';
import { PAL } from '../gfx/palette.ts';
import { drawSprite } from '../gfx/sprite.ts';
import { sprites } from '../gfx/sprites.ts';

export interface HudState {
  /** One or two players' scores. */
  scores: readonly number[];
  /** Whose label blinks, if any. */
  active: number | null;
  frame: number;
  highScore: number;
  /** Craft left, not counting the one in play. */
  reserve: number;
}

/** More than this would run into the right wall. */
const MOST_ICONS = 10;

export function drawHud(ctx: CanvasRenderingContext2D, s: HudState): void {
  s.scores.forEach((score, i) => {
    // The players' scores end below the last letter of 1UP and 2UP, one tile further out.
    const column = i === 0 ? 3 : 22;
    if (i !== s.active || s.frame % 32 < 20) drawTextAt(ctx, `${i + 1}UP`, column, 0, PAL.red);
    drawTextRight(ctx, formatScore(score), (column + 4) * TILE, TILE, PAL.white);
  });
  drawTextAt(ctx, 'HIGH SCORE', 9, 0, PAL.red);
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
