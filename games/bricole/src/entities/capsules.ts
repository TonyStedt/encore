import type { Rng } from '@encore/shared/rng';
import { CAPSULE, SCREEN_H } from '../core/config.ts';
import type { Craft } from './craft.ts';

/** S slow, C catch, E enlarge, D divide, L laser, B break (opens the exit), P player (an extra craft). */
export const CAPSULE_KINDS = ['S', 'C', 'E', 'D', 'L', 'B', 'P'] as const;
export type CapsuleKind = (typeof CAPSULE_KINDS)[number];

/** Falls straight down. */
export class Capsule {
  readonly kind: CapsuleKind;
  readonly x: number;
  y: number;
  /** Frames it has been falling. */
  age = 0;

  constructor(kind: CapsuleKind, x: number, y: number) {
    this.kind = kind;
    this.x = x;
    this.y = y;
  }

  get lost(): boolean {
    return this.y >= SCREEN_H;
  }

  update(): void {
    this.y += CAPSULE.speed;
    this.age++;
  }

  touches(craft: Craft): boolean {
    const across = this.x + CAPSULE.w > craft.x && this.x < craft.x + craft.w;
    return across && this.y + CAPSULE.h > craft.y && this.y < craft.y + craft.h;
  }
}

/**
 * Draws a kind by its weight, leaving out those in `without`. The same kind as last time becomes a D,
 * the only one that can come twice in a row.
 */
export function drawKind(rng: Rng, last: CapsuleKind | null, without: ReadonlySet<CapsuleKind>): CapsuleKind {
  const kinds = CAPSULE_KINDS.filter((kind) => !without.has(kind));
  let left = rng.next() * kinds.reduce((sum, kind) => sum + CAPSULE.weights[kind], 0);
  const drawn = kinds.find((kind) => (left -= CAPSULE.weights[kind]) < 0) ?? 'D';
  return drawn === last ? 'D' : drawn;
}
