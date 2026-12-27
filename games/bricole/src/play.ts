import { Rng } from '@encore/shared/rng';
import { CAPSULE, EXIT, PAUSES, SCREEN_W, START_CRAFT } from './core/config.ts';
import type { Controls } from './core/input.ts';
import { brickScore, extraCraftAt, SCORES } from './core/scores.ts';
import { Ball } from './entities/ball.ts';
import { Beams } from './entities/beams.ts';
import { Capsule, type CapsuleKind, drawKind } from './entities/capsules.ts';
import { Craft } from './entities/craft.ts';
import { type Brick, Bricks } from './world/bricks.ts';
import { ROUNDS } from './world/rounds/index.ts';
import type { Round } from './world/rounds/types.ts';

/**
 * - `playing`: there is at least one ball, resting or flying.
 * - `wreck`: the last ball was lost and the craft breaks up.
 * - `leaving`: the craft goes out through the exit.
 * - `cleared`: a short pause before the next round.
 * - `over`: no craft left.
 */
type Phase = 'playing' | 'wreck' | 'leaving' | 'cleared' | 'over';

/** One game: rounds, bricks, craft, balls, capsules and score. */
export class Play {
  readonly craft = new Craft();
  readonly beams = new Beams();
  bricks!: Bricks;
  /** Empty outside of `playing`. */
  balls: Ball[] = [];
  /** Only one falls at a time. */
  capsule: Capsule | null = null;
  /** Frames since the exit opened. Null: closed. */
  exitFrames: number | null = null;
  phase: Phase = 'playing';
  /** Frames since the phase began. */
  phaseFrames = 0;
  /** A ball has been launched in this game. */
  launched = false;

  /** From 1. */
  round = 1;
  score = 0;
  /** Craft left, not counting the one in play. */
  reserve = START_CRAFT - 1;
  private extrasEarned = 0;

  private readonly rng: Rng;
  private lastKind: CapsuleKind | null = null;
  /** A P has been released for this craft. */
  private playerReleased = false;

  constructor(seed: number) {
    this.rng = new Rng(seed);
    this.startRound(1);
  }

  /** The rounds start over after the last one, until all of them are made. */
  get layout(): Round {
    return ROUNDS[(this.round - 1) % ROUNDS.length];
  }

  update(controls: Controls): void {
    this.phaseFrames++;
    if (this.exitFrames !== null) this.exitFrames++;
    this.bricks.update();
    switch (this.phase) {
      case 'playing':
        this.updatePlaying(controls);
        break;
      case 'wreck':
        if (this.phaseFrames >= PAUSES.wreck) this.nextCraft();
        break;
      case 'leaving':
        this.craft.x += EXIT.speed;
        if (this.craft.x >= SCREEN_W + PAUSES.left * EXIT.speed) this.startRound(this.round + 1);
        break;
      case 'cleared':
        this.craft.update(controls);
        if (this.phaseFrames >= PAUSES.cleared) this.startRound(this.round + 1);
        break;
      case 'over':
        break;
    }
  }

  addScore(points: number): void {
    this.score += points;
    while (this.score >= extraCraftAt(this.extrasEarned)) {
      this.extrasEarned++;
      this.reserve++;
    }
  }

  /** What a capsule does when the craft catches it. */
  take(kind: CapsuleKind): void {
    this.addScore(SCORES.capsule);
    if (kind === 'P') {
      this.reserve++;
      return;
    }
    // Every other capsule ends the power the craft has. A ball it held is let go.
    this.craft.power = null;
    for (const ball of this.balls) if (ball.resting) ball.release(this.craft);
    switch (kind) {
      case 'C':
      case 'E':
      case 'L':
        this.craft.power = kind;
        break;
      case 'S':
        for (const ball of this.balls) ball.slowDown();
        break;
      case 'D':
        this.balls = this.balls.flatMap((ball) => ball.divide());
        break;
      case 'B':
        this.exitFrames ??= 0;
        break;
    }
  }

  private updatePlaying(controls: Controls): void {
    const { craft, bricks } = this;
    const fire = controls.pressed('fire');
    craft.update(controls);
    if (this.exitFrames !== null && craft.atExit) {
      this.addScore(SCORES.exit);
      this.endPlaying('leaving');
      return;
    }

    this.updateCapsule();
    if (fire && craft.armed) this.beams.fire(craft);
    this.beams.update(bricks);
    for (const ball of this.balls) ball.update(craft, bricks, fire);
    this.balls = this.balls.filter((ball) => !ball.lost);
    if (this.balls.some((ball) => !ball.resting)) this.launched = true;

    if (bricks.cleared) this.endPlaying('cleared');
    else if (this.balls.length === 0) this.endPlaying('wreck');
  }

  private updateCapsule(): void {
    const { capsule } = this;
    if (!capsule) return;
    capsule.update();
    const caught = capsule.touches(this.craft);
    if (caught || capsule.lost) this.capsule = null;
    if (caught) this.take(capsule.kind);
  }

  private brickBroke(brick: Brick): void {
    this.addScore(brickScore(brick.kind, this.round));
    if (brick.kind === 'S' || this.capsule || this.balls.length > 1) return;
    if (this.rng.next() >= CAPSULE.chance) return;

    // Nothing the craft already has.
    const without = new Set<CapsuleKind>();
    if (this.craft.power) without.add(this.craft.power);
    if (this.exitFrames !== null) without.add('B');
    if (this.playerReleased) without.add('P');
    const kind = drawKind(this.rng, this.lastKind, without);
    this.lastKind = kind;
    if (kind === 'P') this.playerReleased = true;
    this.capsule = new Capsule(kind, brick.x, brick.y);
  }

  private endPlaying(phase: 'wreck' | 'leaving' | 'cleared'): void {
    this.balls = [];
    this.beams.flying = [];
    this.capsule = null;
    this.enter(phase);
  }

  private nextCraft(): void {
    if (this.reserve === 0) {
      this.enter('over');
      return;
    }
    this.reserve--;
    this.playerReleased = false;
    this.serve();
  }

  private startRound(round: number): void {
    this.round = round;
    this.bricks = new Bricks(this.layout.rows, round, (brick) => this.brickBroke(brick));
    this.serve();
  }

  /** A plain craft in the middle with a new ball on it, and the exit closed. */
  private serve(): void {
    this.exitFrames = null;
    this.craft.reset();
    this.balls = [new Ball(this.craft)];
    this.enter('playing');
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseFrames = 0;
  }
}
