import { SCREEN_H, SCREEN_W } from '../core/config.ts';
import { AURORE, drawAurore } from '../gfx/aurore.ts';
import { drawTextCentered } from '../gfx/font.ts';
import { PAL } from '../gfx/palette.ts';
import { drawSprite } from '../gfx/sprite.ts';
import { craftSprite } from '../gfx/sprites.ts';
import { drawStars } from '../gfx/stars.ts';
import { STORY } from './pages.ts';
import { pageStart, typedLines } from './typed.ts';

const [, STRUCK, ESCAPE, FOLD, ROOM] = STORY.map((_, i) => pageStart(STORY, i));
const TEXT_ROW = 23;
const SHIP = { x: (SCREEN_W - AURORE.w) / 2, y: 64 };
/** The room that closes around the craft. */
const WALLS = { x: 72, y: 72, w: 80, h: 80 };

/** The story, `frame` frames in. Like the ending, it follows from the frame number alone. */
export function drawStory(ctx: CanvasRenderingContext2D, frame: number): void {
  // The sky stops when the room closes.
  drawStars(ctx, Math.min(frame, ROOM));

  const since = frame - STRUCK;
  if (since >= 0 && since < 6) {
    ctx.fillStyle = PAL.white;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  }
  // Whole, then slowly to pieces that end up outside of the screen.
  if (frame < FOLD) {
    const shaking = since >= 0 && since < 60 ? (since % 4 < 2 ? 1 : -1) : 0;
    drawAurore(ctx, SHIP.x + shaking, SHIP.y, Math.max(0, since - 20) ** 1.4 / 700);
  }
  if (frame >= ESCAPE) {
    // Down from the wreck, and then on to the middle of the room.
    const y = Math.min(108, SHIP.y + AURORE.h / 2 + (frame - ESCAPE) * 0.15);
    drawSprite(ctx, craftSprite({ w: 32, guns: 0 }, frame), SCREEN_W / 2 - 16, y);
  }
  if (frame >= FOLD) drawFold(ctx, Math.min(1, (frame - FOLD) / (ROOM + 60 - FOLD)));
  typedLines(STORY, frame).forEach((line, i) => drawTextCentered(ctx, line, TEXT_ROW + i, PAL.white));
}

/** Frames inside each other close in from the edges of the screen, and become walls. `closed` goes from 0 to 1. */
function drawFold(ctx: CanvasRenderingContext2D, closed: number): void {
  const tones = [PAL.iron, PAL.steel, PAL.silver];
  tones.forEach((color, i) => {
    const open = Math.min(1, (1 - closed) * (1.6 - i * 0.3));
    const left = Math.round(WALLS.x * (1 - open)) - 2 + i;
    const top = Math.round(WALLS.y * (1 - open)) - 2 + i;
    const right = Math.round(WALLS.x + WALLS.w + (SCREEN_W - WALLS.x - WALLS.w) * open) + 2 - i;
    const bottom = Math.round(WALLS.y + WALLS.h + (176 - WALLS.y - WALLS.h) * open) + 2 - i;
    ctx.fillStyle = color;
    ctx.fillRect(left, top, right - left, 1);
    ctx.fillRect(left, bottom - 1, right - left, 1);
    ctx.fillRect(left, top, 1, bottom - top);
    ctx.fillRect(right - 1, top, 1, bottom - top);
  });
}
