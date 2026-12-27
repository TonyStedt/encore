import { BOSS } from '../core/config.ts';

/** The outline of LE MASQUE: [row, half its width there], from the crest to the chin. */
const OUTLINE = [[0, 12], [5, 21], [14, 29], [26, 32], [52, 31], [68, 27], [82, 20], [95, 10]] as const;

/** Half the mask's width, in px, on each of its rows. The game and the picture both go by this. */
export const HALF_WIDTHS: readonly number[] = Array.from({ length: BOSS.h }, (_, row) => {
  const i = Math.max(1, OUTLINE.findIndex(([y]) => y >= row));
  const [y0, w0] = OUTLINE[i - 1];
  const [y1, w1] = OUTLINE[i];
  return Math.round(w0 + ((w1 - w0) * (row - y0)) / (y1 - y0));
});
