import { ScoreBoard, ScoreServer } from '@encore/shared/scores';

/** One line of the high-score table. */
export interface ScoreEntry {
  initials: string;
  score: number;
}

export type HighScores = ScoreBoard<ScoreEntry>;

/** Table for a fresh install. The top score is what the HUD shows until beaten. */
const DEFAULTS: readonly ScoreEntry[] = [
  { initials: 'SRT', score: 10000 },
  { initials: 'ACE', score: 9000 },
  { initials: 'JET', score: 8000 },
  { initials: 'VEX', score: 7000 },
  { initials: 'ZIP', score: 6000 },
  { initials: 'ORB', score: 5000 },
  { initials: 'NAV', score: 4000 },
  { initials: 'KIT', score: 3000 },
  { initials: 'BOB', score: 2000 },
  { initials: 'RAY', score: 1000 },
];

/**
 * The top-10 table, saved in localStorage and shared through the score server
 * at `url`. Without one, scores stay in this browser.
 */
export function openHighScores(url = import.meta.env.VITE_SCORES_URL): HighScores {
  return new ScoreBoard<ScoreEntry>(
    {
      key: 'sortie.highscores',
      unsentKey: 'sortie.highscores.pending',
      size: 10,
      house: DEFAULTS,
      parse: parseEntry,
    },
    url ? new ScoreServer<ScoreEntry>(url, { toRow: (entry) => entry, fromRow: parseEntry }) : null,
  );
}

/** An entry from untrusted JSON (localStorage or the score server), or null if it isn't one. */
function parseEntry(value: unknown): ScoreEntry | null {
  const { initials, score } = (value ?? {}) as Record<string, unknown>;
  if (typeof initials !== 'string' || typeof score !== 'number' || !Number.isInteger(score)) return null;
  return { initials, score };
}
