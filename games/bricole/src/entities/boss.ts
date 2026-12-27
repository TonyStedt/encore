import { BOSS, FIELD, SCREEN_H, SHOT } from '../core/config.ts';
import type { Obstacle, Strike } from '../world/bricks.ts';
import { HALF_WIDTHS } from '../world/mask-shape.ts';
import type { Craft } from './craft.ts';

export interface Shot {
  /** Top-left corner. */
  x: number;
  y: number;
  readonly dx: number;
  readonly dy: number;
  age: number;
}

/**
 * LE MASQUE. It opens its mouth, spits a few shots at where the craft is, waits until they are gone,
 * and closes it again. The ball bounces off its outline.
 */
export class Boss implements Obstacle {
  readonly x = BOSS.x;
  readonly y = BOSS.y;
  hits = 0;
  /** Frames left of the flash after a hit. */
  flash = 0;
  /** Frames the mouth has been opening, up to BOSS.opening. 0: closed. */
  mouth = 0;
  shots: Shot[] = [];

  private readonly onHit: () => void;
  private rest: number = BOSS.rest;
  /** Shots spat since the mouth opened, and frames until the next one. */
  private spat = 0;
  private wait = 0;

  constructor(onHit: () => void) {
    this.onHit = onHit;
  }

  get defeated(): boolean {
    return this.hits >= BOSS.hits;
  }

  /** `active`: a ball is flying. Until then it does nothing. */
  update(craft: Craft, active: boolean): void {
    if (this.flash > 0) this.flash--;
    for (const shot of this.shots) {
      shot.x += shot.dx;
      shot.y += shot.dy;
      shot.age++;
    }
    this.shots = this.shots.filter(
      ({ x, y }) => y < SCREEN_H && x + SHOT.size > FIELD.left && x < FIELD.right,
    );
    if (active) this.attack(craft);
  }

  /** The ball counts as one hit until the flash is over, however often it bounces. */
  strike(x: number, y: number, w: number, h: number = w): Strike {
    if (this.defeated || !this.covers(x, y, w, h)) return 'missed';
    if (this.flash === 0) {
      this.hits++;
      this.flash = BOSS.flash;
      this.onHit();
    }
    return 'hit';
  }

  shotHits(craft: Craft): boolean {
    return this.shots.some(
      ({ x, y }) => x + SHOT.size > craft.x && x < craft.x + craft.w && y + SHOT.size > craft.y && y < craft.y + craft.h,
    );
  }

  private attack(craft: Craft): void {
    if (this.rest > 0) {
      this.rest--;
      return;
    }
    if (this.spat === BOSS.shots) {
      if (this.shots.length > 0) return;
      if (--this.mouth > 0) return;
      this.spat = 0;
      this.wait = 0;
      this.rest = BOSS.rest;
      return;
    }
    if (this.mouth < BOSS.opening) {
      this.mouth++;
      return;
    }
    if (this.wait > 0) {
      this.wait--;
      return;
    }
    this.spit(craft);
    this.spat++;
    this.wait = BOSS.between;
  }

  private spit(craft: Craft): void {
    const x = this.x + BOSS.w / 2;
    const y = this.y + BOSS.mouthY;
    const dx = craft.middle - x;
    const dy = craft.y + craft.h / 2 - y;
    const scale = SHOT.speed / Math.hypot(dx, dy);
    this.shots.push({ x: x - SHOT.size / 2, y: y - SHOT.size / 2, dx: dx * scale, dy: dy * scale, age: 0 });
  }

  /** Whether a rectangle overlaps the mask. */
  private covers(x: number, y: number, w: number, h: number): boolean {
    const middle = this.x + BOSS.w / 2;
    const first = Math.max(0, Math.floor(y - this.y));
    const last = Math.min(BOSS.h, Math.ceil(y + h - this.y));
    for (let row = first; row < last; row++) {
      if (x < middle + HALF_WIDTHS[row] && x + w > middle - HALF_WIDTHS[row]) return true;
    }
    return false;
  }
}
