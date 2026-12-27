/** Where the cabinets stand: on a circle that turns to bring the chosen one to the front. */

const WIDEST = (40 * Math.PI) / 180;

export class Turntable {
  readonly count: number;

  constructor(count: number) {
    this.count = count;
  }

  /** Angle between two neighbours. */
  get step(): number {
    return Math.min(WIDEST, (2 * Math.PI) / Math.max(1, this.count));
  }

  /** Enough games to fill the circle, so the last one is next to the first. */
  get wraps(): boolean {
    return this.count * this.step > 2 * Math.PI - 0.01;
  }

  /** Radius that leaves half this space on each side of a cabinet. */
  radius(halfSpace: number): number {
    return halfSpace / Math.sin(this.step / 2);
  }

  /** Steps from `view` to game `i`, the short way round. */
  offset(i: number, view: number): number {
    const d = i - view;
    return this.wraps ? d - Math.round(d / this.count) * this.count : d;
  }

  /** The game nearest to a position, which may be past the end. */
  at(position: number): number {
    const i = Math.round(position);
    if (this.wraps) return ((i % this.count) + this.count) % this.count;
    return Math.max(0, Math.min(this.count - 1, i));
  }
}
