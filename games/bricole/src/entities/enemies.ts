import type { Rng } from '@encore/shared/rng';
import { ENEMY, FIELD, HATCHES, SCREEN_H, WALL } from '../core/config.ts';
import type { Bricks } from '../world/bricks.ts';
import type { Craft } from './craft.ts';

/** A rectangle, by its top-left corner. */
interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Where a destroyed enemy was, for its puff of smoke. */
export interface Puff {
  readonly x: number;
  readonly y: number;
  age: number;
}

/**
 * Comes in through a hatch, feels its way down through the gaps between the bricks, and then drifts in
 * loose curves until it falls out at the bottom. It is never inside a brick.
 */
export class Enemy {
  /** Top-left corner of the part that things bump into. */
  x: number;
  y = FIELD.top - WALL - ENEMY.size;
  age = 0;
  readonly hatch: number;

  /** Sideways direction while looking for a gap: 1 or -1. */
  private side: number;
  /** Times it has turned round since it last got any further down. */
  private turns = 0;
  /** In a dead end: px left to climb, and then to go sideways before trying to go down again. */
  private climb = 0;
  private sidle = 0;
  /** Drifting: where it is on its circle, in radians, and which way round. Null: still among the bricks. */
  private angle: number | null = null;
  private spin = 1;

  constructor(hatch: number, rng: Rng) {
    this.hatch = hatch;
    this.x = HATCHES.xs[hatch] + (HATCHES.w - ENEMY.size) / 2;
    this.side = rng.pick([1, -1]);
  }

  get w(): number {
    return ENEMY.size;
  }

  get h(): number {
    return ENEMY.size;
  }

  get lost(): boolean {
    return this.y >= SCREEN_H;
  }

  /** Still in the hatch. */
  get entering(): boolean {
    return this.y < FIELD.top;
  }

  update(bricks: Bricks, rng: Rng): void {
    this.age++;
    if (this.entering) this.y += ENEMY.speed;
    else if (this.angle !== null) this.drift(this.angle, bricks, rng);
    else if (this.y > bricks.bottom) this.angle = this.side > 0 ? Math.PI / 2 : -Math.PI / 2;
    else this.seek(bricks, rng);
  }

  private seek(bricks: Bricks, rng: Rng): void {
    const { speed } = ENEMY;
    if (this.climb > 0) {
      this.climb -= speed;
      if (!this.move(0, -speed, bricks)) this.climb = 0;
      return;
    }
    if (this.sidle > 0) this.sidle -= speed;
    else if (this.move(0, speed, bricks)) {
      this.turns = 0;
      return;
    }
    if (this.move(this.side * speed, 0, bricks)) return;
    this.side = -this.side;
    if (++this.turns < 2) return;
    this.turns = 0;
    this.climb = rng.range(16, 120);
    this.sidle = rng.range(16, 100);
  }

  private drift(angle: number, bricks: Bricks, rng: Rng): void {
    const { circle, sink, turn } = ENEMY.drift;
    if (rng.next() < 0.01) this.spin = -this.spin;
    const moved = this.move(Math.sin(angle) * circle, Math.cos(angle) * circle + sink, bricks);
    // Against a wall or a brick, it turns quickly until the way is free.
    this.angle = angle + this.spin * (moved ? turn : 0.2);
  }

  /** Returns whether there was room. If not, it stays where it is. */
  private move(dx: number, dy: number, bricks: Bricks): boolean {
    const x = this.x + dx;
    const y = this.y + dy;
    if (x < FIELD.left || x + ENEMY.size > FIELD.right || y < FIELD.top) return false;
    if (bricks.blocks(x, y, ENEMY.size)) return false;
    this.x = x;
    this.y = y;
    return true;
  }
}

/** All enemies of the moment, and the hatches they come through. */
export class Enemies {
  flying: Enemy[] = [];
  puffs: Puff[] = [];
  /** Frames that each hatch has been opening, up to HATCHES.opening. 0: closed. */
  readonly hatches: number[] = HATCHES.xs.map(() => 0);
  private wait: number = ENEMY.first;

  /** `active`: a ball is flying, so new ones may come. */
  update(craft: Craft, bricks: Bricks, round: number, active: boolean, rng: Rng): void {
    if (active && this.flying.length < Math.min(round, ENEMY.most) && --this.wait <= 0) {
      this.wait = ENEMY.every;
      this.flying.push(new Enemy(farthestHatch(craft), rng));
    }
    this.hatches.forEach((open, i) => {
      const needed = this.flying.some((enemy) => enemy.hatch === i && enemy.entering);
      this.hatches[i] = Math.min(HATCHES.opening, Math.max(0, open + (needed ? 1 : -1)));
    });
    for (const enemy of this.flying) {
      if (enemy.entering && this.hatches[enemy.hatch] < HATCHES.opening) continue;
      enemy.update(bricks, rng);
    }
    this.flying = this.flying.filter((enemy) => !enemy.lost);
    this.updatePuffs();
  }

  updatePuffs(): void {
    for (const puff of this.puffs) puff.age++;
    this.puffs = this.puffs.filter((puff) => puff.age < ENEMY.puff);
  }

  /** Destroys an enemy that the box touches, and returns it. */
  hit(box: Box): Enemy | null {
    const enemy = this.flying.find((e) => overlap(e, box));
    if (!enemy) return null;
    this.flying = this.flying.filter((e) => e !== enemy);
    this.puffs.push({ x: enemy.x + ENEMY.size / 2, y: enemy.y + ENEMY.size / 2, age: 0 });
    return enemy;
  }

  clear(): void {
    this.flying = [];
    this.hatches.fill(0);
    this.wait = ENEMY.first;
  }
}

function farthestHatch(craft: Craft): number {
  const away = HATCHES.xs.map((x) => Math.abs(x + HATCHES.w / 2 - craft.middle));
  return away.indexOf(Math.max(...away));
}

function overlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
