import { ScoreBoard, ScoreServer, type ScoreRow } from '@encore/shared/scores';
import type { GoalName } from '../entities/endings';

/** What is left of a run when it is over. */
export interface Result {
  readonly score: number;
  /** Forks taken: false = left, true = right. */
  readonly route: readonly boolean[];
  /** The stage where it ended, 1 to 5. */
  readonly stage: number;
  /** The goal that was reached, if any. */
  readonly goal: GoalName | null;
  /** Time on the road, in frames. */
  readonly time: number;
}

export interface Entry extends Result {
  readonly name: string;
}

export type HighScores = ScoreBoard<Entry>;

const TABLE_SIZE = 20;
export const NAME_LENGTH = 3;

/** The table before anyone has played: [initials, score, route, frames for a finished run]. */
const HOUSE: readonly (readonly [name: string, score: number, route: string, time?: number])[] = [
  ['SOL', 40_000_000, 'LLRR', 16_987],
  ['MAR', 35_000_000, 'RLRL', 17_553],
  ['PIP', 30_000_000, 'LLLR', 17_821],
  ['ZOE', 25_000_000, 'LRLL', 17_868],
  ['KIT', 20_000_000, 'LLLL', 18_422],
  ['LUZ', 8_000_000, 'RRRR'],
  ['BEN', 7_000_000, 'LRRL'],
  ['IDA', 6_200_000, 'RLL'],
  ['TEO', 5_400_000, 'LLR'],
  ['RIO', 4_800_000, 'RRL'],
  ['UMA', 4_200_000, 'LRR'],
  ['GUS', 3_600_000, 'LL'],
  ['NEL', 3_100_000, 'RL'],
  ['FAY', 2_600_000, 'RR'],
  ['OTO', 2_200_000, 'LR'],
  ['JAN', 1_800_000, 'L'],
  ['EVA', 1_400_000, 'R'],
  ['VIC', 1_000_000, 'L'],
  ['DOT', 600_000, ''],
  ['ACE', 300_000, ''],
];

/**
 * The best runs, kept in the browser and shared through the score server at `url`.
 * Runs driven before there was a server are sent too, the first time.
 */
export function openHighScores(url = import.meta.env.VITE_SCORES_URL): HighScores {
  return new ScoreBoard<Entry>(
    {
      key: 'escapade.scores',
      unsentKey: 'escapade.scores.unsent',
      size: TABLE_SIZE,
      house: HOUSE.map(fromHouse),
      parse: (value) => (isEntry(value) ? value : null),
      played: (entry) => !isHouse(entry),
    },
    url ? new ScoreServer<Entry>(url, { toRow, fromRow }) : null,
  );
}

function fromHouse([name, score, forks, time]: (typeof HOUSE)[number]): Entry {
  const route = [...forks].map((side) => side === 'R');
  const goal = time ? ('ABCDE'[route.filter(Boolean).length] as GoalName) : null;
  return { name, score, route, stage: route.length + 1, goal, time: time ?? 0 };
}

function isHouse({ name, score }: Entry): boolean {
  return HOUSE.some((house) => house[0] === name && house[1] === score);
}

function isEntry(value: unknown): value is Entry {
  const e = value as Partial<Entry> | null;
  return (
    typeof e?.name === 'string' &&
    typeof e.score === 'number' &&
    typeof e.stage === 'number' &&
    typeof e.time === 'number' &&
    Array.isArray(e.route) &&
    (e.goal === null || (typeof e.goal === 'string' && 'ABCDE'.includes(e.goal)))
  );
}

/** The run goes in `details` as route/stage/goal/frames, e.g. LRRL/5/C/19234. */
function toRow({ name, score, route, stage, goal, time }: Entry): ScoreRow {
  const forks = route.map((right) => (right ? 'R' : 'L')).join('');
  return { initials: name, score, details: `${forks}/${stage}/${goal ?? '-'}/${time}` };
}

function fromRow(row: unknown): Entry | null {
  const { initials, score, details } = (row ?? {}) as Record<string, unknown>;
  const run = /^([LR]{0,4})\/([1-5])\/([A-E-])\/(\d{1,6})$/.exec(typeof details === 'string' ? details : '');
  if (typeof initials !== 'string' || typeof score !== 'number' || !run) return null;
  return {
    name: initials,
    score,
    route: [...run[1]].map((side) => side === 'R'),
    stage: Number(run[2]),
    goal: run[3] === '-' ? null : (run[3] as GoalName),
    time: Number(run[4]),
  };
}
