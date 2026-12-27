/** Text that types itself out, a page at a time. Everything follows from the frame number. */
export type Page = readonly string[];

/** Frames per letter, and how long a finished page stays. */
const LETTER = 3;
const HOLD = 110;

const letters = (page: Page) => page.reduce((sum, line) => sum + line.length, 0);
const length = (page: Page) => letters(page) * LETTER + HOLD;

/** Frames until the page with this index begins. For the number of pages: until everything is over. */
export function pageStart(pages: readonly Page[], index: number): number {
  return pages.slice(0, index).reduce((sum, page) => sum + length(page), 0);
}

/** The lines to show, as far as they have been typed. Empty once everything is over. */
export function typedLines(pages: readonly Page[], frame: number): string[] {
  const index = pages.findIndex((_, i) => frame < pageStart(pages, i + 1));
  if (index < 0) return [];
  let left = Math.floor((frame - pageStart(pages, index)) / LETTER);
  return pages[index].map((line) => {
    const shown = line.slice(0, Math.max(0, left));
    left -= line.length;
    return shown;
  });
}
