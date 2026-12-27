import type { Sounds } from './audio/audio.ts';
import { BOSS, CAPSULE, ENEMY, INTRO, NOTICE_FRAMES, SCREEN_W } from './core/config.ts';
import type { Input } from './core/input.ts';
import { Capsule, type CapsuleKind } from './entities/capsules.ts';
import { BACKGROUNDS } from './gfx/background.ts';
import { drawBricks, drawBrickShadows } from './gfx/bricks.ts';
import { capsuleSprite } from './gfx/capsules.ts';
import { belowHatches, drawExit, drawHatch, drawShadow, Field } from './gfx/field.ts';
import { drawTextCentered } from './gfx/font.ts';
import { PAL } from './gfx/palette.ts';
import { drawSprite, type Sprite } from './gfx/sprite.ts';
import { craftSprite, sprites } from './gfx/sprites.ts';
import { drawCrumbling, drawMask, maskSprite, shotSprite } from './gfx/mask.ts';
import { drawPuff } from './gfx/puff.ts';
import { enemySprite } from './gfx/solids.ts';
import { drawWreck } from './gfx/wreck.ts';
import { Play } from './play.ts';
import { BOSS_ROUND } from './world/rounds/index.ts';
import { drawEnding, ENDING_FRAMES } from './ui/ending.ts';
import { drawHud } from './ui/hud.ts';

/** Messages, in tile rows: below the lowest bricks, above the craft. */
const LINE_1 = 22;
const LINE_2 = 24;

/** A press meant for the fight can't skip the ending in its first frames. */
const ENDING_GUARD = 60;

/** The machine around the playfield: pausing, messages and drawing. */
export class Game {
  play: Play;
  paused = false;

  private readonly input: Input;
  private readonly field = new Field();
  /** Dev builds: how many backgrounds ahead of the round's own. */
  private backgroundOffset = 0;
  /** Best score since the page was opened. */
  private highScore = 0;
  private frame = 0;
  private sensitivity: number;
  private notice = '';
  private noticeFrames = 0;
  private readonly sounds: Sounds;

  constructor(input: Input, sounds: Sounds) {
    this.input = input;
    this.sounds = sounds;
    this.play = this.newPlay();
    this.sensitivity = input.sensitivity;
  }

  update(): void {
    const { input } = this;
    input.poll();
    this.frame++;
    if (this.noticeFrames > 0) this.noticeFrames--;
    if (input.sensitivity !== this.sensitivity) {
      this.sensitivity = input.sensitivity;
      this.show(`MOUSE ${this.sensitivity}%`);
    }
    if (input.pressed('mute')) this.show(this.sounds.toggleMute() ? 'SOUND OFF' : 'SOUND ON');

    if (this.paused) {
      // The press that resumes the game does nothing else.
      if (input.pressed('pause') || input.pressed('fire')) this.setPaused(false);
      return;
    }
    if (input.pressed('pause') || input.released) {
      this.setPaused(true);
      return;
    }
    if (this.play.phase === 'over') {
      if (input.pressed('fire')) this.play = this.newPlay();
      return;
    }
    if (this.play.phase === 'won' && input.pressed('fire') && this.play.phaseFrames > ENDING_GUARD) {
      // The first press skips to the end, the next one starts a new game.
      if (this.play.phaseFrames < ENDING_FRAMES) this.play.phaseFrames = ENDING_FRAMES;
      else this.play = this.newPlay();
      if (this.play.phase === 'won') this.sounds.stopTune();
      return;
    }
    this.play.update(input);
    this.highScore = Math.max(this.highScore, this.play.score);
  }

  /** The clock picks which capsules will come. Everything after that is reproducible. */
  private newPlay(): Play {
    return new Play(Date.now(), (name) => this.sounds.play(name));
  }

  private setPaused(paused: boolean): void {
    this.paused = paused;
    this.sounds.setPaused(paused);
  }

  private show(notice: string): void {
    this.notice = notice;
    this.noticeFrames = NOTICE_FRAMES;
  }

  render(ctx: CanvasRenderingContext2D): void {
    const { play } = this;
    if (play.phase === 'won') {
      drawEnding(ctx, play.phaseFrames);
      this.drawMessages(ctx);
      return;
    }
    const { craft, capsule, boss } = play;
    const bricks = play.bricks.standing;
    ctx.fillStyle = PAL.black;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    const craftNow = craftSprite(craft, this.frame);
    const things: [Sprite, number, number][] = [];
    if (play.phase !== 'wreck' && play.phase !== 'over') things.push([craftNow, craft.x, craft.y]);
    for (const beam of play.beams.flying) things.push([sprites.beam, beam.x, beam.y]);
    if (capsule) things.push([capsuleSprite(capsule.kind, capsule.age), capsule.x, capsule.y]);
    for (const ball of play.balls) things.push([sprites.ball, ball.x, ball.y]);

    for (const shot of boss?.shots ?? []) things.push([shotSprite(shot.age), shot.x, shot.y]);
    const bossStands = boss !== null && play.phase !== 'crumble';

    const inset = (enemySprite(play.layout.enemy, 0).w - ENEMY.size) / 2;
    const enemies = play.enemies.flying.map((enemy): [Sprite, number, number] => {
      const sprite = enemySprite(play.layout.enemy, Math.floor(enemy.age / ENEMY.spinEvery));
      return [sprite, enemy.x - inset, enemy.y - inset];
    });

    this.field.setBackground((play.layout.background + this.backgroundOffset) % BACKGROUNDS);
    this.field.drawGround(ctx, (layer) => {
      drawBrickShadows(layer, bricks);
      if (bossStands) drawShadow(layer, maskSprite(boss), boss.x, boss.y);
      for (const [sprite, x, y] of [...enemies, ...things]) drawShadow(layer, sprite, x, y);
    });
    if (play.phase === 'wreck') drawWreck(ctx, craftNow, craft.x, craft.y, play.phaseFrames);
    this.field.drawWalls(ctx);
    if (play.exitFrames !== null) drawExit(ctx, play.exitFrames);
    play.enemies.hatches.forEach((frames, i) => drawHatch(ctx, i, frames));
    drawBricks(ctx, bricks);
    if (bossStands) drawMask(ctx, boss);
    else if (boss) drawCrumbling(ctx, boss.x, boss.y, play.phaseFrames);
    belowHatches(ctx, () => {
      for (const [sprite, x, y] of enemies) drawSprite(ctx, sprite, x, y);
    });
    for (const puff of play.enemies.puffs) drawPuff(ctx, puff);
    for (const [sprite, x, y] of things) drawSprite(ctx, sprite, x, y);
    drawHud(ctx, { score: play.score, highScore: this.highScore, reserve: play.reserve });
    this.drawMessages(ctx);
  }

  private drawMessages(ctx: CanvasRenderingContext2D): void {
    const { play } = this;
    if (this.paused) {
      drawTextCentered(ctx, 'PAUSED', LINE_1, PAL.white);
      drawTextCentered(ctx, 'CLICK TO GO ON', LINE_2, PAL.yellow);
    } else if (play.phase === 'over') {
      drawTextCentered(ctx, 'GAME OVER', LINE_1, PAL.white);
      drawTextCentered(ctx, 'CLICK TO PLAY AGAIN', LINE_2, PAL.yellow);
    } else if (play.phase === 'intro') {
      drawTextCentered(ctx, `ROUND ${play.round}`, LINE_1, PAL.white);
      if (play.phaseFrames >= INTRO.round) drawTextCentered(ctx, 'READY', LINE_2, PAL.white);
    } else if (play.phase === 'playing' && !play.launched) {
      drawTextCentered(ctx, 'CLICK OR SPACE', LINE_1, PAL.white);
      drawTextCentered(ctx, 'TO LAUNCH', LINE_2, PAL.white);
    }
    if (this.noticeFrames > 0) drawTextCentered(ctx, this.notice, 26, PAL.yellow);
  }

  /** Dev builds: drop a capsule in the middle, in place of any that is falling. */
  dropCapsule(kind: CapsuleKind): void {
    if (this.play.phase === 'playing' && !this.play.boss) this.play.capsule = new Capsule(kind, SCREEN_W / 2 - CAPSULE.w / 2, 140);
  }

  /** Dev builds: go straight to the next round. From the boss, one more hit defeats it. */
  skipRound(): void {
    const { play } = this;
    if (play.boss) play.boss.hits = BOSS.hits - 1;
    else if (play.phase !== 'over' && play.round < BOSS_ROUND) play.startRound(play.round + 1);
  }

  /** Dev builds: look at the next background. */
  nextBackground(): void {
    this.backgroundOffset = (this.backgroundOffset + 1) % BACKGROUNDS;
  }
}
