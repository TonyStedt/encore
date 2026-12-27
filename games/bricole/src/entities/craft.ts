import { CRAFT, FIELD } from '../core/config.ts';
import type { Controls } from '../core/input.ts';

/** The part of the craft a ball lands on. */
export type Zone = 'end' | 'between' | 'middle';

/** What a capsule has given the craft, by the capsule's letter. Each one replaces the last. */
export type Power = 'C' | 'E' | 'L';

/** The NAVETTE. It follows the controls directly, without inertia. */
export class Craft {
  readonly y = CRAFT.y;
  readonly h = CRAFT.h;
  /** Changes a step at a time when the craft enlarges or shrinks. */
  w: number = CRAFT.w;
  /** Left edge. */
  x = 0;
  power: Power | null = null;
  /** How far the laser guns are out, from 0 to CRAFT.gunStages. */
  guns = 0;
  private morphFrames = 0;

  constructor() {
    this.reset();
  }

  get middle(): number {
    return this.x + this.w / 2;
  }

  /** It can shoot once the guns are all the way out. */
  get armed(): boolean {
    return this.power === 'L' && this.guns === CRAFT.gunStages;
  }

  /** Against the right wall, where the exit is. */
  get atExit(): boolean {
    return this.x + this.w >= FIELD.right;
  }

  /** Back to the middle, in its plain shape. */
  reset(): void {
    this.power = null;
    this.guns = 0;
    this.w = CRAFT.w;
    this.x = (FIELD.left + FIELD.right - this.w) / 2;
  }

  update(controls: Controls): void {
    this.morph();
    const x = controls.aim === null ? this.x + controls.move : controls.aim - this.w / 2 + controls.move;
    this.x = Math.min(FIELD.right - this.w, Math.max(FIELD.left, x));
  }

  /** Which part is `offset` px from the middle. */
  zoneAt(offset: number): Zone {
    const inner = this.w / 2 - CRAFT.end;
    const distance = Math.abs(offset);
    if (distance > inner) return 'end';
    return distance > inner / 2 ? 'between' : 'middle';
  }

  /** Take a step towards the shape that goes with the power. The middle stays where it is. */
  private morph(): void {
    if (++this.morphFrames % CRAFT.morphEvery !== 0) return;
    const width = this.power === 'E' ? CRAFT.wide : CRAFT.w;
    const change = Math.sign(width - this.w) * CRAFT.widthStep;
    this.w += change;
    this.x -= change / 2;
    this.guns += Math.sign((this.power === 'L' ? CRAFT.gunStages : 0) - this.guns);
  }
}
