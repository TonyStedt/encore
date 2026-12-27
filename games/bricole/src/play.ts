import { Rng } from '@encore/shared/rng';
import type { SoundName } from './audio/audio.ts';
import { BALL, BEAM, BOSS, CAPSULE, ENEMY, EXIT, INTRO, PAUSES, SCREEN_W, START_CRAFT } from './core/config.ts';
import type { Controls } from './core/input.ts';
import { brickScore, extraCraftAt, SCORES } from './core/scores.ts';
import { Ball } from './entities/ball.ts';
import { Beams } from './entities/beams.ts';
import { Boss } from './entities/boss.ts';
import { Capsule, type CapsuleKind, drawKind } from './entities/capsules.ts';
import { Craft } from './entities/craft.ts';
import { Enemies } from './entities/enemies.ts';
import { type Brick, Bricks } from './world/bricks.ts';
import { BOSS_ROUND, bossRound, ROUNDS } from './world/rounds/index.ts';
import type { Round } from './world/rounds/types.ts';

/**
 * - `intro`: the round number and READY. The craft moves, with a ball on it that can't be fired yet.
 * - `playing`: there is at least one ball, resting or flying.
 * - `wreck`: the last ball was lost and the craft breaks up.
 * - `leaving`: the craft goes out through the exit.
 * - `cleared`: a short pause before the next round.
 * - `crumble`: the boss is defeated and falls apart.
 * - `won`: the ending. It lasts until the player starts a new game.
 * - `over`: no craft left.
 */
type Phase = 'intro' | 'playing' | 'wreck' | 'leaving' | 'cleared' | 'crumble' | 'won' | 'over';

/** The sound that goes with the start of a phase, and with a capsule that has its own. */
const ENTERING: Partial<Record<Phase, SoundName>> = { wreck: 'lost', crumble: 'bossFall', won: 'ending', over: 'over' };
const CAUGHT: Partial<Record<CapsuleKind, SoundName>> = { E: 'enlarge', B: 'exit', P: 'extra' };

/** One game: rounds, bricks, craft, balls, capsules and score. */
export class Play {
  readonly craft = new Craft();
  readonly beams = new Beams();
  readonly enemies = new Enemies();
  bricks!: Bricks;
  /** Only in the last round. A new one for each craft, so all the hits have to be made with one. */
  boss: Boss | null = null;
  /** Empty outside of `intro` and `playing`. */
  balls: Ball[] = [];
  /** Only one falls at a time. */
  capsule: Capsule | null = null;
  /** Frames since the exit opened. Null: closed. */
  exitFrames: number | null = null;
  phase: Phase = 'intro';
  /** Frames since the phase began. */
  phaseFrames = 0;
  /** A ball has been launched in this game. */
  launched = false;
  /** For the debug overlay: the last ball comes back from the bottom, and the boss's shots do nothing. */
  safe = false;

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

  private readonly sound: (name: SoundName) => void;

  constructor(seed: number, sound: (name: SoundName) => void = () => {}, round = 1) {
    this.sound = sound;
    this.rng = new Rng(seed);
    this.startRound(round);
  }

  get layout(): Round {
    return this.round === BOSS_ROUND ? bossRound : ROUNDS[this.round - 1];
  }

  update(controls: Controls): void {
    this.phaseFrames++;
    if (this.exitFrames !== null) this.exitFrames++;
    this.bricks.update();
    if (this.phase !== 'playing') this.enemies.updatePuffs();
    switch (this.phase) {
      case 'intro':
        this.craft.update(controls);
        for (const ball of this.balls) ball.follow(this.craft);
        if (this.phaseFrames >= INTRO.round + INTRO.ready) this.enter('playing');
        break;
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
      case 'crumble':
        this.craft.update(controls);
        if (this.phaseFrames >= BOSS.crumble) this.enter('won');
        break;
      case 'won':
      case 'over':
        break;
    }
  }

  addScore(points: number): void {
    this.score += points;
    while (this.score >= extraCraftAt(this.extrasEarned)) {
      this.extrasEarned++;
      this.reserve++;
      this.sound('extra');
    }
  }

  /** What a capsule does when the craft catches it. */
  take(kind: CapsuleKind): void {
    this.addScore(SCORES.capsule);
    this.sound(CAUGHT[kind] ?? 'capsule');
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
    if (fire && craft.armed && this.beams.fire(craft)) this.sound('laser');
    this.beams.update(bricks);
    for (const ball of this.balls) ball.update(craft, this.boss ?? bricks, fire);
    if (this.balls.some((ball) => ball.landed)) this.sound('craft');
    if (this.safe && this.balls.every((ball) => ball.lost)) this.balls[0].comeBack();
    this.balls = this.balls.filter((ball) => !ball.lost);
    if (!this.boss) this.updateEnemies();
    if (this.balls.some((ball) => !ball.resting)) this.launched = true;

    if (this.boss) this.updateBoss(this.boss);
    else if (bricks.cleared) this.endPlaying('cleared');
    if (this.phase !== 'playing') return;
    if (this.balls.length === 0) this.endPlaying('wreck');
  }

  private updateBoss(boss: Boss): void {
    boss.update(this.craft, this.balls.some((ball) => !ball.resting));
    if (boss.shots.some((shot) => shot.age === 0)) this.sound('bossShot');
    if (boss.defeated) this.endPlaying('crumble');
    else if (!this.safe && boss.shotHits(this.craft)) this.endPlaying('wreck');
  }

  private bossHit(): void {
    this.addScore(SCORES.boss);
    this.sound('bossHit');
  }

  private updateEnemies(): void {
    const { craft, bricks, enemies, beams } = this;
    enemies.update(craft, bricks, this.round, this.balls.some((ball) => !ball.resting), this.rng);
    const hit = (x: number, y: number, w: number, h: number) => {
      const enemy = enemies.hit({ x, y, w, h });
      if (enemy) {
        this.addScore(SCORES.enemy);
        this.sound('enemy');
      }
      return enemy;
    };
    for (const ball of this.balls) {
      if (ball.resting) continue;
      const enemy = hit(ball.x, ball.y, BALL.size, BALL.size);
      if (enemy) ball.deflect(enemy.x + ENEMY.size / 2, enemy.y + ENEMY.size / 2);
    }
    beams.flying = beams.flying.filter((beam) => !hit(beam.x, beam.y, BEAM.w, BEAM.h));
    hit(craft.x, craft.y, craft.w, craft.h);
  }

  private updateCapsule(): void {
    const { capsule } = this;
    if (!capsule) return;
    capsule.update();
    const caught = capsule.touches(this.craft);
    if (caught || capsule.lost) this.capsule = null;
    if (caught) this.take(capsule.kind);
  }

  private brickHit(brick: Brick, broke: boolean): void {
    this.sound(brick.kind === 'S' || brick.kind === 'X' ? 'metal' : 'brick');
    if (broke) this.brickBroke(brick);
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

  private endPlaying(phase: 'wreck' | 'leaving' | 'cleared' | 'crumble'): void {
    if (this.boss) this.boss.shots = [];
    this.balls = [];
    this.beams.flying = [];
    this.capsule = null;
    this.enemies.clear();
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

  /** Also where the debug keys and tests come in. */
  startRound(round: number): void {
    this.round = round;
    this.bricks = new Bricks(this.layout.rows, round, (brick, broke) => this.brickHit(brick, broke));
    this.serve();
    this.sound(round === 1 ? 'start' : this.boss ? 'bossRound' : 'round');
  }

  /** A plain craft in the middle with a new ball on it, and the exit closed. */
  private serve(): void {
    this.exitFrames = null;
    this.craft.reset();
    this.boss = this.round === BOSS_ROUND ? new Boss(() => this.bossHit()) : null;
    this.balls = [new Ball(this.craft)];
    this.beams.flying = [];
    this.capsule = null;
    this.enemies.clear();
    this.enter('intro');
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.phaseFrames = 0;
    const sound = ENTERING[phase];
    if (sound) this.sound(sound);
  }
}
