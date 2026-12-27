import { FIELD } from '../core/config.ts';
import { BACKGROUND_TONES, type Tones } from './palette.ts';
import { newCanvas } from './sprite.ts';

/** Tone of one pixel of a pattern that repeats every w x h pixels. */
interface Pattern {
  readonly w: number;
  readonly h: number;
  tone(x: number, y: number): keyof Tones;
}

/** Bands that pass over and under each other. */
const weave: Pattern = {
  w: 16,
  h: 16,
  tone(x, y) {
    const across = x < 8 === y < 8;
    const side = (across ? y : x) % 8;
    if (side === 0) return 'light';
    if (side === 7) return 'line';
    // The band dips under its neighbour at both ends.
    const along = (across ? x : y) % 8;
    return along === 0 || along === 7 ? 'line' : 'base';
  },
};

const HEX_CENTRES = [[0, 0], [16, 0], [8, 12], [0, 24], [16, 24], [-8, 12], [24, 12]] as const;

const hexagons: Pattern = {
  w: 16,
  h: 24,
  tone(x, y) {
    const near = HEX_CENTRES.map(([cx, cy]) => ({ d: Math.hypot(x - cx, y - cy), cx, cy })).sort((a, b) => a.d - b.d);
    const edge = near[1].d - near[0].d;
    if (edge < 1.6) return 'line';
    const upperLeft = x - near[0].cx + (y - near[0].cy) < 0;
    return edge < 4 && upperLeft ? 'light' : 'base';
  },
};

/** Tracks as straight runs [x1, y1, x2, y2] that join up across the tile's edges, and their pads. */
const TRACKS = [
  [0, 6, 12, 6], [12, 6, 12, 20], [12, 20, 31, 20], [0, 20, 5, 20], [5, 20, 5, 31], [5, 0, 5, 1],
  [22, 0, 22, 12], [22, 26, 22, 31], [22, 12, 31, 12], [0, 12, 6, 12], [26, 6, 31, 6],
] as const;
const PADS = [[5, 1], [22, 26], [6, 12], [26, 6]] as const;

const circuit: Pattern = {
  w: 32,
  h: 32,
  tone(x, y) {
    const pad = PADS.some(([px, py]) => Math.max(Math.abs(x - px), Math.abs(y - py)) === 1);
    const onTrack = (tx: number, ty: number) =>
      TRACKS.some(([x1, y1, x2, y2]) => tx >= x1 && tx <= x2 && ty >= y1 && ty <= y2);
    if (pad || onTrack(x, y)) return 'light';
    return onTrack(x - 1, y - 1) ? 'line' : 'base';
  },
};

/** Overlapping round scales, the lower rows on top. */
const scales: Pattern = {
  w: 16,
  h: 16,
  tone(x, y) {
    for (const [cx, cy] of [[8, 16], [0, 8], [16, 8], [8, 0], [0, -8], [16, -8]]) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (y + 0.5 > cy || d > 8.6) continue;
      if (d > 7.4) return 'line';
      return d > 6.2 && x < cx ? 'light' : 'base';
    }
    return 'base';
  },
};

const PATTERNS = [weave, hexagons, circuit, scales];
export const BACKGROUNDS = PATTERNS.length;

/** Paint background `index` over the whole field. */
export function paintBackground(ctx: CanvasRenderingContext2D, index: number): void {
  const pattern = PATTERNS[index];
  const tones = BACKGROUND_TONES[index];
  const tile = newCanvas(pattern.w, pattern.h);
  for (let y = 0; y < pattern.h; y++) {
    for (let x = 0; x < pattern.w; x++) {
      tile.ctx.fillStyle = tones[pattern.tone(x, y)];
      tile.ctx.fillRect(x, y, 1, 1);
    }
  }
  for (let y = FIELD.top; y < FIELD.bottom; y += pattern.h) {
    for (let x = FIELD.left; x < FIELD.right; x += pattern.w) ctx.drawImage(tile.canvas, x, y);
  }
}
