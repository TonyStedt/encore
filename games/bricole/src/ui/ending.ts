import { SCREEN_H, SCREEN_W } from '../core/config.ts';
import { AURORE, drawAurore } from '../gfx/aurore.ts';
import { drawTextCentered } from '../gfx/font.ts';
import { PAL } from '../gfx/palette.ts';
import { drawSprite } from '../gfx/sprite.ts';
import { craftSprite } from '../gfx/sprites.ts';
import { drawStars } from '../gfx/stars.ts';
import { ENDING, ENDING_FRAMES } from './pages.ts';
import { pageStart, typedLines } from './typed.ts';

const [, TURN, WHOLE, HOME, EYES] = ENDING.map((_, i) => pageStart(ENDING, i));

const TEXT_ROW = 23;
const SHIP = { x: (SCREEN_W - AURORE.w) / 2, y: 76 };

/** The ending, `frame` frames in. */
export function drawEnding(ctx: CanvasRenderingContext2D, frame: number): void {
  // The stars drift until time turns, then slow down, stop, and go back faster.
  const since = Math.max(0, frame - TURN);
  const drift = since < 120 ? frame - since ** 2 / 120 : TURN - (since - 120);
  drawStars(ctx, drift);

  if (frame >= ENDING_FRAMES) {
    drawTextCentered(ctx, 'THE END', 14, PAL.white);
    drawTextCentered(ctx, 'CLICK TO GO ON', 18, PAL.yellow);
    return;
  }

  // The pieces start coming in when time turns, and meet as the text says so.
  if (since > 0 && frame < EYES) {
    const left = 1 - Math.min(1, (frame - TURN) / (WHOLE + 100 - TURN));
    drawAurore(ctx, SHIP.x, SHIP.y, left * left * (3 - 2 * left) * 1.6);
  }
  if (frame >= HOME && frame < EYES) {
    // The craft comes up from below and goes in.
    const y = SCREEN_H - (frame - HOME) * 1.2;
    const dock = SHIP.y + AURORE.h - 6;
    if (y > dock) drawSprite(ctx, craftSprite({ w: 32, guns: 0 }, frame), SCREEN_W / 2 - 16, y);
  }
  if (frame >= EYES + 60) drawEyes(ctx, frame - EYES - 60);
  typedLines(ENDING, frame).forEach((line, i) => drawTextCentered(ctx, line, TEXT_ROW + i, PAL.white));
}

/** Two slanted eyes light up in the dark. */
function drawEyes(ctx: CanvasRenderingContext2D, frame: number): void {
  const open = Math.min(4, Math.floor(frame / 10));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const half = Math.min(open, Math.round(4 * Math.sin(((i + 0.5) / 18) * Math.PI)));
      const x = SCREEN_W / 2 + side * (8 + i) - (side < 0 ? 1 : 0);
      ctx.fillStyle = Math.abs(i - 7) < 2 ? PAL.yellow : PAL.red;
      ctx.fillRect(x, 96 - half - Math.floor(i / 3), 1, 2 * half);
    }
  }
}
