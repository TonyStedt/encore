import { hz, noise, run, tone, type Voice } from './synth.ts';

/**
 * Every sound effect, with its volume. The three bounces are the heart of the game: one clear tone each,
 * all from the same chord (D, A and D), so that play makes its own rhythm.
 */
export const EFFECTS = {
  /** The ball on the craft. */
  craft: (v: Voice) => tone(v, { from: hz(62), dur: 0.09, vol: 0.3, hold: 0.4 }),
  /** The ball or a beam on a coloured brick. */
  brick: (v: Voice) => tone(v, { from: hz(81), dur: 0.075, vol: 0.22, hold: 0.4 }),
  /** The same on silver or gold: a small bell. */
  metal: (v: Voice) => {
    tone(v, { from: hz(98), dur: 0.32, vol: 0.18, hold: 0.1 });
    tone(v, { from: hz(93), dur: 0.2, vol: 0.12, hold: 0.1 });
  },
  laser: (v: Voice) => tone(v, { from: 1900, to: 260, dur: 0.15, vol: 0.2, hold: 0.4 }),
  capsule: (v: Voice) => run(v, [74, 81], { step: 0.07, vol: 0.2 }),
  /** The craft grows. */
  enlarge: (v: Voice) => run(v, [62, 66, 69, 74, 78, 81], { step: 0.045, vol: 0.2 }),
  /** The exit opens: a shimmer that rises. */
  exit: (v: Voice) => {
    run(v, [69, 76, 71, 78, 73, 80, 76, 83, 78, 85], { step: 0.05, vol: 0.16 });
    noise(v, { from: 600, to: 5000, dur: 0.5, vol: 0.08 });
  },
  extra: (v: Voice) => run(v, [74, 78, 81, 86, 81, 86, 90], { step: 0.075, vol: 0.2 }),
  enemy: (v: Voice) => {
    noise(v, { from: 6000, to: 500, dur: 0.22, vol: 0.3 });
    tone(v, { from: 900, to: 120, dur: 0.18, vol: 0.14 });
  },
  /** The craft breaks up. */
  lost: (v: Voice) => {
    noise(v, { from: 4000, to: 120, dur: 1, vol: 0.45 });
    run(v, [69, 65, 62, 58, 55, 51, 48, 44], { step: 0.1, vol: 0.2 });
  },
  bossHit: (v: Voice) => {
    tone(v, { from: 210, to: 90, dur: 0.22, vol: 0.3, hold: 0.3 });
    tone(v, { from: 317, to: 140, dur: 0.16, vol: 0.18 });
    noise(v, { from: 2500, to: 300, dur: 0.12, vol: 0.2 });
  },
  bossShot: (v: Voice) => {
    tone(v, { from: 130, to: 520, dur: 0.24, vol: 0.24, hold: 0.5 });
    noise(v, { from: 900, to: 3000, dur: 0.22, vol: 0.18, hold: 0.4 });
  },
  /** The boss falls apart, as long as its crumbling. */
  bossFall: (v: Voice) => {
    noise(v, { from: 3000, to: 60, dur: 2.7, vol: 0.5, hold: 0.4 });
    for (let i = 0; i < 12; i++) tone(v, { from: 330 / 1.12 ** i, to: 110 / 1.12 ** i, dur: 0.2, vol: 0.16, at: i * 0.2 });
  },
} as const;

export type EffectName = keyof typeof EFFECTS;
