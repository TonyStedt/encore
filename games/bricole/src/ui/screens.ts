import { ENTRY, FLOW, SCREEN_W, TILE } from '../core/config.ts';
import type { ScoreEntry } from '../core/highscores.ts';
import type { CapsuleKind } from '../entities/capsules.ts';
import { capsuleSprite } from '../gfx/capsules.ts';
import { drawText, drawTextAt, drawTextCentered, drawTextRight, drawTextScaled } from '../gfx/font.ts';
import { drawLogo, LOGO } from '../gfx/logo.ts';
import { PAL } from '../gfx/palette.ts';
import { drawSprite } from '../gfx/sprite.ts';
import { craftSprite, sprites } from '../gfx/sprites.ts';
import { drawStars } from '../gfx/stars.ts';
import { type InitialsEntry, LETTERS } from './entry.ts';

const CAPSULES: readonly (readonly [kind: CapsuleKind, name: string])[] = [
  ['S', 'SLOW'], ['C', 'CATCH'], ['E', 'ENLARGE'], ['D', 'DIVIDE'], ['L', 'LASER'], ['B', 'BREAK'], ['P', 'PLAYER'],
];

const blink = (frame: number) => Math.floor(frame / 30) % 2 === 0;

/** What starts a game, or asks for a coin. */
export function startHint(credits: number): string {
  return FLOW.freePlay || credits > 0 ? 'CLICK TO START' : 'INSERT COIN';
}

export function drawTitle(ctx: CanvasRenderingContext2D, frame: number, credits: number): void {
  drawStars(ctx, frame);
  drawLogo(ctx, Math.floor((SCREEN_W - LOGO.w) / 2), 36);

  // The craft plays with the ball below the name.
  const swing = (n: number) => Math.abs(((n + 60) % 240) - 120) - 60;
  const x = SCREEN_W / 2 + swing(frame);
  drawSprite(ctx, craftSprite({ w: 32, guns: 0 }, frame), x - 16, 116);
  const flight = (frame % 60) / 60;
  drawSprite(ctx, sprites.ball, x - 2, 111 - 4 * 26 * flight * (1 - flight));

  if (blink(frame)) drawTextCentered(ctx, startHint(credits), 17, PAL.yellow);
  drawTextCentered(ctx, '1 PLAYER:  ENTER OR 1', 19, PAL.white);
  drawTextCentered(ctx, '2 PLAYERS: PRESS 2   ', 21, PAL.white);

  CAPSULES.forEach(([kind, name], i) => {
    const left = i % 2 === 0 ? 36 : 124;
    const y = 184 + Math.floor(i / 2) * 13;
    drawSprite(ctx, capsuleSprite(kind, frame), left, y);
    drawText(ctx, name, left + 22, y, PAL.grey);
  });
  drawTextCentered(ctx, FLOW.freePlay ? 'FREE PLAY' : `CREDIT ${credits}`, 30, PAL.cyan);
}

export function drawHighScores(ctx: CanvasRenderingContext2D, entries: readonly ScoreEntry[], frame: number, newRank: number): void {
  drawStars(ctx, frame);
  drawTextCentered(ctx, 'THE BEST', 5, PAL.red);
  drawTextRight(ctx, 'SCORE', 13 * TILE, 8 * TILE, PAL.cyan);
  drawTextRight(ctx, 'ROUND', 20 * TILE, 8 * TILE, PAL.cyan);
  drawTextAt(ctx, 'NAME', 22, 8, PAL.cyan);
  entries.forEach(({ initials, score, round }, i) => {
    const row = 10 + i * 2;
    // A new entry flashes.
    const color = i === newRank ? (frame % 16 < 8 ? PAL.yellow : PAL.red) : i === 0 ? PAL.yellow : PAL.white;
    drawTextRight(ctx, String(i + 1), 4 * TILE, row * TILE, color);
    drawTextRight(ctx, String(score), 13 * TILE, row * TILE, color);
    drawTextRight(ctx, round, 19 * TILE, row * TILE, color);
    drawTextAt(ctx, initials, 22, row, color);
  });
}

export function drawEntry(ctx: CanvasRenderingContext2D, entry: InitialsEntry, player: number | null, score: number, rank: number): void {
  drawStars(ctx, entry.frames);
  if (player !== null) drawTextCentered(ctx, `PLAYER ${player + 1}`, 5, PAL.cyan);
  drawTextCentered(ctx, `NUMBER ${rank + 1} OF ALL TIME`, 7, PAL.red);
  drawTextCentered(ctx, String(score), 9, PAL.white);
  drawTextCentered(ctx, 'YOUR INITIALS', 12, PAL.yellow);

  for (let i = 0; i < 3; i++) {
    const x = SCREEN_W / 2 - 48 + i * 36;
    const current = i === entry.initials.length;
    const letter = entry.initials[i] ?? (current && entry.frames % 20 < 14 ? LETTERS[entry.letter] : ' ');
    drawTextScaled(ctx, letter, x, 116, 3, current ? PAL.yellow : PAL.white);
    ctx.fillStyle = current ? PAL.yellow : PAL.steel;
    ctx.fillRect(x, 140, 21, 2);
  }

  [...LETTERS].forEach((letter, i) => {
    drawText(ctx, letter, ENTRY.x + i * ENTRY.letterW, 176, i === entry.letter ? PAL.yellow : PAL.grey);
  });
  const middle = ENTRY.x + entry.position;
  drawSprite(ctx, sprites.ball, middle - 3, 187);
  drawSprite(ctx, craftSprite({ w: 32, guns: 0 }, entry.frames), middle - 16, 192);
  drawTextCentered(ctx, 'MOVE TO CHOOSE', 26, PAL.grey);
  drawTextCentered(ctx, 'CLICK OR SPACE TO TAKE IT', 28, PAL.grey);
  drawTextCentered(ctx, `TIME ${entry.secondsLeft}`, 30, PAL.red);
}
