import { BOSS, SHOT } from '../core/config.ts';
import type { Boss } from '../entities/boss.ts';
import { HALF_WIDTHS } from '../world/mask-shape.ts';
import { PAL } from './palette.ts';
import { buildSprite, drawSprite, type Sprite } from './sprite.ts';

/** How far the mouth opens, in pictures. */
const MOUTHS = 4;

/** Stone from lit to dark, then the band's metal, then what glows inside. */
const COLORS = ['#e8dcc0', '#b8a888', '#847460', '#50443c', '#241c1c', '#e0a030', PAL.red];
const FLASHING = ['#ffffff', '#fff4d8', '#e8d0a8', '#b89878', '#684838', '#fff0a0', PAL.yellow];
const [LIT, DARK, METAL, GLOW] = [1, 5, 6, 7];

export function maskSprite({ mouth, flash }: Boss): Sprite {
  const open = Math.round((mouth / BOSS.opening) * (MOUTHS - 1));
  return (flash > 0 && flash % 4 < 2 ? flashing : calm)[open];
}

const SHOT_ROWS = ['..111..', '.12221.', '1233321', '1234321', '1233321', '.12221.', '..111..'];
const shots = [
  [PAL.red, PAL.ember, PAL.yellow, PAL.white],
  [PAL.darkRed, PAL.red, PAL.ember, PAL.yellow],
].map((colors) => buildSprite({ rows: SHOT_ROWS, colors }));

export function shotSprite(age: number): Sprite {
  return shots[Math.floor(age / SHOT.flickerEvery) % shots.length];
}

const CHUNK = 8;
const STRIP = 4;
const FALL = 34;

/** The defeated mask, `age` frames after the last hit: from the top, strip by strip, it breaks and falls. */
export function drawCrumbling(ctx: CanvasRenderingContext2D, x: number, y: number, age: number): void {
  const mask = calm[MOUTHS - 1];
  const strips = BOSS.h / STRIP;
  const every = (BOSS.crumble - FALL) / strips;
  for (let s = 0; s < strips; s++) {
    const loose = age - s * every;
    if (loose >= FALL) continue;
    for (let c = 0; c < BOSS.w / CHUNK; c++) {
      let left = x + c * CHUNK;
      let top = y + s * STRIP;
      if (loose > 0) {
        // Pieces near the edges are thrown farther out. The last bits flicker away.
        if (loose > FALL / 2 && (Math.floor(age) + c + s) % 3 === 0) continue;
        left += (c - 3.5) * 0.12 * loose + ((s * 5 + c * 3) % 5) - 2;
        top += 0.06 * loose * loose - ((s * 3 + c * 7) % 4) * 0.25 * loose;
      } else {
        // What still stands trembles.
        left += Math.floor(age / 2) % 2;
      }
      ctx.drawImage(mask.image, c * CHUNK, s * STRIP, CHUNK, STRIP, Math.floor(left), Math.floor(top), CHUNK, STRIP);
    }
  }
}

export function drawMask(ctx: CanvasRenderingContext2D, boss: Boss): void {
  drawSprite(ctx, maskSprite(boss), boss.x, boss.y);
}

/** A soft bump around (cx, cy), 1 at its top. */
const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);

/** Is (x, y) in the slanted eye? x is measured from the middle, on either side. */
const eye = (x: number, y: number) => {
  const slant = y - 42 + (x - 14) * 0.35;
  return ((x - 14) / 9) ** 2 + (slant / 3.6) ** 2 < 1;
};

/** Half the height of the mouth's opening at x. */
const mouthHalf = (x: number, open: number) => (2 + 8 * open) * Math.sqrt(Math.max(0, 1 - (x / (15 - 3 * open)) ** 2));

const calm = Array.from({ length: MOUTHS }, (_, i) => carve(i / (MOUTHS - 1), COLORS));
const flashing = Array.from({ length: MOUTHS }, (_, i) => carve(i / (MOUTHS - 1), FLASHING));

/** The mask as a relief: how far each point stands out. x is measured from the middle, on either side. */
function relief(x: number, y: number, open: number): number {
  const edge = x / (HALF_WIDTHS[Math.min(BOSS.h - 1, Math.max(0, Math.round(y)))] + 1);
  const tall = (y - 48) / 52;
  let h = 26 * Math.sqrt(Math.max(0, 1 - 0.75 * edge ** 2 - 0.55 * tall ** 2));
  // Brow, frowning towards the nose.
  h += 6 * Math.exp(-(((y - 33 + (x - 12) * 0.4) / 3) ** 2)) * (x > 3 && x < 26 ? 1 : 0.4);
  // Eye sockets, nose, nostrils, cheekbones.
  h -= 7 * bump(x, y, 14, 42, 11, 7);
  h += 9 * bump(x, 0, 0, 0, 4 + Math.max(0, y - 40) * 0.12, 1) * (y > 34 && y < 60 ? (y - 28) / 30 : 0);
  h -= 3 * bump(x, y, 4, 60, 2, 1.5);
  h += 5 * bump(x, y, 21, 56, 7, 5);
  // Grooves from the nose down past the mouth.
  h -= 3 * Math.exp(-(((x - 9 - (y - 56) * 0.45) / 1.6) ** 2)) * (y > 56 && y < 80 ? 1 : 0);
  // Lips around the mouth, and the chin.
  const lip = Math.abs(Math.abs(y - BOSS.mouthY) - mouthHalf(x, open) - 2);
  if (x < 16) h += 3.5 * Math.exp(-((lip / 1.8) ** 2));
  h += 3 * bump(x, y, 0, 91, 6, 4);
  // Rays carved in the forehead.
  if (y < 22) h += 1.2 * Math.cos((x / (y + 14)) * 26);
  return h;
}

function carve(open: number, colors: readonly string[]): Sprite {
  const rows = Array.from({ length: BOSS.h }, (_, y) => {
    let row = '';
    for (let column = 0; column < BOSS.w; column++) {
      const signed = column + 0.5 - BOSS.w / 2;
      const x = Math.abs(signed);
      if (x > HALF_WIDTHS[y]) row += '.';
      else row += tone(signed, x, y, open);
    }
    return row;
  });
  return buildSprite({ rows, colors });
}

function tone(signed: number, x: number, y: number, open: number): number {
  const inMouth = Math.abs(y - BOSS.mouthY) < mouthHalf(x, open);
  if (inMouth) return open > 0.5 && Math.abs(y - BOSS.mouthY) < mouthHalf(x, open) - 4 && x < 7 ? GLOW : DARK;
  if (eye(x, y)) return Math.hypot(x - 13, y - 42.5) < 2.2 ? GLOW : DARK;

  // Lit from the upper left. The relief is the same on both sides, the light is not.
  const at = (dx: number, dy: number) => relief(Math.abs(signed + dx), y + dy, open);
  const slopeX = (at(1, 0) - at(-1, 0)) / 2;
  const slopeY = (at(0, 1) - at(0, -1)) / 2;
  const light = (0.5 * slopeX + 0.62 * slopeY + 0.6) / Math.hypot(slopeX, slopeY, 1);
  const shade = light > 0.78 ? 0 : light > 0.5 ? 1 : light > 0.18 ? 2 : light > -0.2 ? 3 : 4;

  // A metal band across the forehead, with studs.
  const band = Math.abs(y - 25 + x * 0.12);
  if (band < 2.5) return shade <= 2 && band < 1.8 ? (Math.round(x) % 8 === 0 ? LIT : METAL) : DARK - 1;
  return LIT + shade;
}
