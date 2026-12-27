import type { BrickKind } from '../world/bricks.ts';

/** Every colour drawn in the game comes from here. */
export const PAL = {
  black: '#000000',
  white: '#ffffff',
  silver: '#c8d0d8',
  grey: '#909aa6',
  steel: '#5c6672',
  iron: '#303844',
  red: '#ff2818',
  ember: '#ff7848',
  darkRed: '#98100c',
  yellow: '#ffe028',
  cyan: '#58d8ff',
} as const;

/** Dark tones for one background: the ground, its lines, and the lit edges. */
export interface Tones {
  readonly base: string;
  readonly line: string;
  readonly light: string;
}

export const BACKGROUND_TONES: readonly Tones[] = [
  { base: '#101c68', line: '#080e40', light: '#2436a0' },
  { base: '#0c4830', line: '#06281a', light: '#187050' },
  { base: '#103c60', line: '#08203a', light: '#1c6090' },
  { base: '#581824', line: '#300c14', light: '#882c38' },
];

/** A brick's lit edge, face and dark edge. */
export interface BrickTones {
  readonly light: string;
  readonly face: string;
  readonly dark: string;
}

export const BRICK_TONES: Record<BrickKind, BrickTones> = {
  W: { light: '#ffffff', face: '#e4e4ec', dark: '#8c8c9c' },
  O: { light: '#ffc078', face: '#ff8c1c', dark: '#a04c00' },
  C: { light: '#c0f8ff', face: '#58d8ff', dark: '#1c80a8' },
  G: { light: '#a0ff90', face: '#2cd02c', dark: '#0c7410' },
  R: { light: '#ff9080', face: '#f42c1c', dark: '#90100c' },
  B: { light: '#98b0ff', face: '#3860f8', dark: '#182c9c' },
  M: { light: '#ffb0ff', face: '#f048e0', dark: '#8c1884' },
  Y: { light: '#fffcb0', face: '#ffe028', dark: '#a88400' },
  S: { light: '#f4f8fc', face: '#a8b0bc', dark: '#586070' },
  X: { light: '#fff0a0', face: '#d8a820', dark: '#785000' },
};
