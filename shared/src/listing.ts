/** The arcade page's list of games: what the score server sends, and the rules an entry follows. */

/** A sheet of equal frames that plays on a game's screen, read left to right, top to bottom. */
export interface Clip {
  /** URL of the sheet. */
  readonly sheet: string;
  /** Frames in a full row. */
  readonly across: number;
  readonly frames: number;
  readonly fps: number;
}

export interface Best {
  readonly initials: string;
  readonly score: number;
}

/** The parts of a listing that are typed in. */
export interface ListingText {
  readonly title: string;
  readonly line: string;
  /** Address of the game itself. */
  readonly play: string;
  /** The cabinet's main colour and its stripes, as #rrggbb. */
  readonly colours: readonly [string, string];
}

export interface Listing extends ListingText {
  /** The game's id on the score server, e.g. "sortie". */
  readonly id: string;
  /** URL of one frame from the game. */
  readonly picture: string;
  /** Null: the picture stays still. */
  readonly clip: Clip | null;
}

export interface ListedGame extends Listing {
  /** Null: nobody has a score yet. */
  readonly best: Best | null;
}

export const MAX_TITLE = 12;
export const MAX_LINE = 60;
export const MAX_FRAMES = 240;

const ID = /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/;
/** Only characters the arcade font has. */
const TITLE = /^[A-Z0-9 .!?'&+:-]+$/;
const COLOUR = /^#[0-9a-f]{6}$/;

export function isId(id: string): boolean {
  return ID.test(id);
}

/** What is wrong with a listing, in words for the person typing it, or null. */
export function textProblem(text: ListingText): string | null {
  const title = text.title.trim();
  if (!title) return 'Give the game a title.';
  if (title.length > MAX_TITLE) return `The title can be ${MAX_TITLE} characters at most.`;
  if (!TITLE.test(title)) return "The title can use A to Z, 0 to 9, spaces and . ! ? ' & + : -";
  if (!text.line.trim()) return 'Write one line about the game.';
  if (text.line.trim().length > MAX_LINE) return `The line can be ${MAX_LINE} characters at most.`;
  if (!isWebAddress(text.play)) return 'The address must start with https:// (or http://).';
  if (!text.colours.every((c) => COLOUR.test(c))) return 'Pick two colours.';
  return null;
}

/** What is wrong with a clip's numbers, or null. */
export function clipProblem(clip: Omit<Clip, 'sheet'>): string | null {
  const whole = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max;
  if (!whole(clip.frames, MAX_FRAMES)) return `A clip has 1 to ${MAX_FRAMES} frames.`;
  if (!whole(clip.across, clip.frames)) return 'Frames in a row must be between 1 and the number of frames.';
  if (!whole(clip.fps, 60)) return 'A clip plays at 1 to 60 frames a second.';
  return null;
}

/** The list in a server's answer, or null if it isn't one. Entries that break the rules are left out. */
export function parseListedGames(data: unknown): ListedGame[] | null {
  if (!Array.isArray(data)) return null;
  return data.map(parseListedGame).filter((game) => game !== null);
}

function parseListedGame(data: unknown): ListedGame | null {
  if (typeof data !== 'object' || data === null) return null;
  const { id, title, line, play, colours, picture, clip, best } = data as Record<string, unknown>;
  if (typeof id !== 'string' || !isId(id)) return null;
  if (typeof title !== 'string' || typeof line !== 'string' || typeof play !== 'string') return null;
  if (!Array.isArray(colours) || colours.length !== 2 || !colours.every((c) => typeof c === 'string')) return null;
  if (typeof picture !== 'string') return null;
  const text: ListingText = { title, line, play, colours: [colours[0], colours[1]] };
  if (textProblem(text)) return null;
  return { id, ...text, picture, clip: parseClip(clip), best: parseBest(best) };
}

function parseClip(data: unknown): Clip | null {
  if (typeof data !== 'object' || data === null) return null;
  const { sheet, across, frames, fps } = data as Record<string, unknown>;
  if (typeof sheet !== 'string') return null;
  if (typeof across !== 'number' || typeof frames !== 'number' || typeof fps !== 'number') return null;
  const clip = { sheet, across, frames, fps };
  return clipProblem(clip) ? null : clip;
}

function parseBest(data: unknown): Best | null {
  if (typeof data !== 'object' || data === null) return null;
  const { initials, score } = data as Record<string, unknown>;
  return typeof initials === 'string' && typeof score === 'number' ? { initials, score } : null;
}

function isWebAddress(address: string): boolean {
  if (!URL.canParse(address)) return false;
  return ['https:', 'http:'].includes(new URL(address).protocol);
}
