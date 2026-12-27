import { ScoreBoard, ScoreServer } from '@encore/shared/scores';

export interface ScoreEntry {
  readonly initials: string;
  readonly score: number;
  /** The round it ended in, '1' to '33', or 'ALL' for a finished game. */
  readonly round: string;
}

export type HighScores = ScoreBoard<ScoreEntry>;

const house = (initials: string, score: number, round: number): ScoreEntry => ({ initials, score, round: String(round) });

/** The table before anyone has played. */
const HOUSE: readonly ScoreEntry[] = [
  house('BRI', 50_000, 10),
  house('COL', 45_000, 9),
  house('NAV', 40_000, 8),
  house('AUR', 35_000, 7),
  house('MAS', 30_000, 6),
  house('LUC', 25_000, 5),
  house('ZOE', 20_000, 4),
  house('MAX', 15_000, 3),
  house('EVE', 10_000, 2),
  house('LEO', 5_000, 1),
];

/** Saved in this browser, and shared through the score server at `url` if there is one. */
export function openHighScores(url?: string): HighScores {
  return new ScoreBoard<ScoreEntry>(
    { key: 'bricole.scores', unsentKey: 'bricole.scores.unsent', size: 10, house: HOUSE, parse: parseEntry },
    url
      ? new ScoreServer<ScoreEntry>(url, {
          toRow: ({ initials, score, round }) => ({ initials, score, details: round }),
          fromRow: (row) => parseEntry({ ...Object(row), round: Object(row).details }),
        })
      : null,
  );
}

/** Null for anything that isn't an entry. */
export function parseEntry(value: unknown): ScoreEntry | null {
  const { initials, score, round } = Object(value) as Record<string, unknown>;
  if (typeof initials !== 'string' || !/^[A-Z]{3}$/.test(initials)) return null;
  if (typeof score !== 'number' || !Number.isInteger(score) || score <= 0) return null;
  if (typeof round !== 'string' || !/^([1-9]|[12]\d|3[0-3]|ALL)$/.test(round)) return null;
  return { initials, score, round };
}
