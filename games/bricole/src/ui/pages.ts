import { type Page, pageStart } from './typed.ts';

/** How it begins. */
export const STORY: readonly Page[] = [
  ['THE AURORE WAS NEARLY HOME', '', 'WHEN SOMETHING STRUCK.'],
  ['NO WARNING,', '', 'AND NO ONE IN SIGHT.'],
  ['ONE SMALL CRAFT GOT AWAY:', '', 'THE NAVETTE.'],
  ['BUT AHEAD OF IT', '', 'THE SKY WAS FOLDING.'],
  ['SOMEONE HAD MADE A ROOM,', '', 'AND CLOSED THE DOOR.'],
];

/** How it ends. */
export const ENDING: readonly Page[] = [
  ['THE MASK IS DUST.', '', 'THE FOLD COMES OPEN.'],
  ['TIME TURNS ROUND,', '', 'AND RUNS THE OTHER WAY.'],
  ['PIECE BY PIECE, THE AURORE', '', 'IS WHOLE AGAIN.'],
  ['THE NAVETTE IS HOME.'],
  ['BUT A MASK IS MADE', '', 'TO BE WORN AGAIN.'],
];

export const STORY_FRAMES = pageStart(STORY, STORY.length);
/** Frames until THE END shows. From then on, nothing changes. */
export const ENDING_FRAMES = pageStart(ENDING, ENDING.length);
