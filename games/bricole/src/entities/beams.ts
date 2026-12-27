import { BEAM, FIELD } from '../core/config.ts';
import type { Bricks } from '../world/bricks.ts';
import type { Craft } from './craft.ts';

export interface Beam {
  readonly x: number;
  y: number;
}

/** The laser's shots. They leave in pairs, but each beam flies and stops by itself. */
export class Beams {
  flying: Beam[] = [];

  /** Returns whether there was room for another pair. */
  fire(craft: Craft): boolean {
    if (this.flying.length + 2 > BEAM.pairs * 2) return false;
    const y = craft.y - BEAM.h;
    this.flying.push({ x: craft.x + BEAM.inset, y }, { x: craft.x + craft.w - BEAM.inset - BEAM.w, y });
    return true;
  }

  update(bricks: Bricks): void {
    this.flying = this.flying.filter((beam) => {
      beam.y -= BEAM.speed;
      return beam.y >= FIELD.top && bricks.strike(beam.x, beam.y, BEAM.w, BEAM.h) === 'missed';
    });
  }
}
