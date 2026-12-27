import { hz, tone, type Voice } from './synth.ts';

/** One voice of a tune: [MIDI note, or null for a rest, length in beats]. 60 is middle C. */
type Part = readonly (readonly [note: number | null, beats: number])[];

export interface Tune {
  /** Seconds per beat. */
  readonly beat: number;
  /** At most three voices, like the chip, each with its volume. All parts are equally long. */
  readonly parts: readonly { readonly vol: number; readonly notes: Part }[];
}

const LEAD = 0.17;
const SECOND = 0.09;
const BASS = 0.13;

/** One bar of the ending's waltz: a root that sounds through it, and two notes on the beats after it. */
const WALTZ: readonly (readonly [root: number, third: number, fifth: number])[] = [
  [50, 65, 69], [45, 64, 69], [43, 62, 70], [50, 65, 69], [50, 65, 69], [46, 65, 70], [43, 62, 70], [45, 61, 64],
  [50, 66, 69], [50, 66, 69], [43, 62, 67], [45, 61, 64], [50, 66, 69], [45, 64, 69], [45, 61, 67], [50, 62, 66],
];

/** All tunes are our own. */
export const TUNES = {
  /** A new game. As long as the intro of a round, like the next two. */
  start: {
    beat: 0.11,
    parts: [
      { vol: LEAD, notes: [[74, 1], [69, 1], [74, 1], [77, 1], [81, 2], [79, 1], [77, 1], [76, 2], [81, 1], [85, 1], [86, 4]] },
      { vol: SECOND, notes: [[65, 4], [69, 4], [64, 2], [69, 2], [66, 4]] },
      { vol: BASS, notes: [[50, 2], [57, 2], [53, 2], [57, 2], [45, 2], [57, 2], [50, 4]] },
    ],
  },
  round: {
    beat: 0.1,
    parts: [
      { vol: LEAD, notes: [[69, 1], [74, 1], [76, 1], [77, 3], [76, 1], [79, 1], [81, 4]] },
      { vol: BASS, notes: [[50, 3], [58, 3], [55, 2], [57, 4]] },
    ],
  },
  bossRound: {
    beat: 0.15,
    parts: [
      { vol: LEAD, notes: [[62, 1], [63, 1], [62, 1], [56, 3], [62, 1], [63, 1], [68, 1], [67, 3]] },
      { vol: BASS, notes: [[38, 3], [44, 3], [38, 3], [43, 3]] },
    ],
  },
  over: {
    beat: 0.2,
    parts: [
      { vol: LEAD, notes: [[74, 1], [72, 1], [69, 2], [70, 1], [69, 1], [65, 2], [64, 1], [61, 1], [62, 4]] },
      { vol: BASS, notes: [[50, 4], [46, 4], [45, 2], [50, 4]] },
    ],
  },
  /** Sixteen bars in three: sad while the pieces drift, bright when time has turned. Then the eyes open. */
  ending: {
    beat: 0.3,
    parts: [
      {
        vol: LEAD,
        notes: [
          [69, 1], [74, 1], [77, 1], [76, 2], [74, 1], [70, 1], [74, 1], [79, 1], [77, 2], [76, 1],
          [74, 1], [77, 1], [81, 1], [82, 2], [81, 1], [79, 1], [77, 1], [76, 1], [73, 2], [76, 1],
          [78, 2], [76, 1], [74, 1], [76, 1], [78, 1], [79, 2], [83, 1], [81, 3],
          [78, 1], [81, 1], [86, 1], [85, 2], [83, 1], [81, 1], [79, 1], [76, 1], [74, 3],
          [62, 1], [63, 2], [56, 3],
        ],
      },
      { vol: SECOND, notes: [...WALTZ.flatMap(([, third, fifth]) => [[null, 1], [third, 1], [fifth, 1]] as const), [null, 6]] },
      { vol: BASS, notes: [...WALTZ.map(([root]) => [root, 3] as const), [38, 3], [44, 3]] },
    ],
  },
  /** For entering initials. */
  initials: {
    beat: 0.15,
    parts: [
      {
        vol: LEAD,
        notes: [
          [74, 2], [78, 1], [81, 1], [79, 2], [76, 2], [78, 2], [74, 1], [76, 1], [73, 4],
          [71, 2], [74, 1], [79, 1], [78, 2], [74, 2], [76, 2], [73, 2], [74, 4],
        ],
      },
      { vol: BASS, notes: [[50, 4], [45, 4], [47, 4], [45, 4], [43, 4], [50, 4], [45, 4], [50, 4]] },
    ],
  },
} as const satisfies Record<string, Tune>;

export type TuneName = keyof typeof TUNES;

/** Seconds. */
export function tuneLength({ beat, parts }: Tune): number {
  return parts[0].notes.reduce((sum, [, beats]) => sum + beats, 0) * beat;
}

export function playTune(v: Voice, { beat, parts }: Tune): void {
  for (const { vol, notes } of parts) {
    let at = 0;
    for (const [note, beats] of notes) {
      const dur = beats * beat;
      // Slightly detached.
      if (note !== null) tone(v, { from: hz(note), dur: dur * 0.92, vol, at, hold: 0.5 });
      at += dur;
    }
  }
}
