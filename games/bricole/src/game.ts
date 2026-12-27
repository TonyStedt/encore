import type { Sounds } from './audio/audio.ts';
import { BOSS, CAPSULE, ENEMY, FLOW, INTRO, NOTICE_FRAMES, SCREEN_W } from './core/config.ts';
import type { HighScores } from './core/highscores.ts';
import type { Input } from './core/input.ts';
import { Capsule, type CapsuleKind } from './entities/capsules.ts';
import { Flow, scoreOf } from './flow.ts';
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
import type { Play } from './play.ts';
import { drawEnding } from './ui/ending.ts';
import { drawHud } from './ui/hud.ts';
import { drawEntry, drawHighScores, drawTitle, startHint } from './ui/screens.ts';
import { drawStory } from './ui/story.ts';

/** Messages, in tile rows: below the lowest bricks, above the craft. */
const LINE_1 = 22;
const LINE_2 = 24;
const NOTICE_ROW = 26;

/** What the player sees and hears: pausing, notices and drawing. `Flow` decides what happens. */
export class Game {
  readonly flow: Flow;
  paused = false;

  private readonly input: Input;
  private readonly field = new Field();
  /** Dev builds: how many backgrounds ahead of the round's own. */
  private backgroundOffset = 0;
  private frame = 0;
  private sensitivity: number;
  private notice = '';
  private noticeFrames = 0;
  private readonly sounds: Sounds;

  constructor(input: Input, sounds: Sounds, highScores: HighScores) {
    this.input = input;
    this.sounds = sounds;
    // The clock picks which capsules will come. Everything after that is reproducible.
    this.flow = new Flow(sounds, highScores, () => Date.now());
    this.sensitivity = input.sensitivity;
  }

  /** The cursor is needed when the craft isn't there to follow the mouse. */
  get showsCursor(): boolean {
    return this.paused || this.flow.attract;
  }

  update(): void {
    const { input, flow } = this;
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
      if (input.pressed('pause') || input.pressed('fire') || input.pressed('start')) this.setPaused(false);
      return;
    }
    if (flow.mode === 'play' && (input.pressed('pause') || input.released)) {
      this.setPaused(true);
      return;
    }
    const wasAttract = flow.attract;
    flow.update(input);
    if (flow.attract && !wasAttract) input.freeMouse();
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
    const { flow } = this;
    const { mode, frames, play } = flow;
    if (play?.phase === 'won') drawEnding(ctx, play.phaseFrames);
    else if (play) this.drawPlay(ctx, play);
    else if (mode === 'title') drawTitle(ctx, frames, flow.credits);
    else if (mode === 'scores') drawHighScores(ctx, flow.highScores.entries, frames, flow.newRank);
    else if (mode === 'entry') {
      const score = scoreOf(flow.players[flow.active]);
      drawEntry(ctx, flow.entry, flow.players.length > 1 ? flow.active : null, score, flow.highScores.rank(score));
    } else drawStory(ctx, frames);

    const telling = play?.phase === 'won' || mode === 'story' || mode === 'intro';
    if (!telling) {
      drawHud(ctx, {
        scores: flow.players.map(scoreOf),
        active: mode === 'play' && flow.players.length > 1 ? flow.active : null,
        frame: this.frame,
        highScore: flow.highScore,
        reserve: play?.reserve ?? 0,
      });
    }
    this.drawMessages(ctx);
  }

  private drawPlay(ctx: CanvasRenderingContext2D, play: Play): void {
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
  }

  private drawMessages(ctx: CanvasRenderingContext2D): void {
    const { flow } = this;
    const { play, mode } = flow;
    const blink = this.frame % 60 < 30;
    const player = `PLAYER ${flow.active + 1}`;
    const two = flow.players.length > 1;
    if (this.paused) {
      drawTextCentered(ctx, 'PAUSED', LINE_1, PAL.white);
      drawTextCentered(ctx, 'CLICK TO GO ON', LINE_2, PAL.yellow);
    } else if (mode === 'demo') {
      if (blink) drawTextCentered(ctx, startHint(flow.credits), LINE_1, PAL.yellow);
    } else if (mode === 'story' || mode === 'intro') {
      drawTextCentered(ctx, mode === 'story' ? 'CLICK TO SKIP' : startHint(flow.credits), 30, PAL.steel);
    } else if (mode === 'over') {
      if (two) drawTextCentered(ctx, player, LINE_1, PAL.cyan);
      drawTextCentered(ctx, 'GAME OVER', LINE_2, PAL.white);
    } else if (mode === 'continue') {
      const free = FLOW.freePlay || flow.credits > 0;
      drawTextCentered(ctx, `${two ? `${player}, ` : ''}CONTINUE? ${flow.secondsToContinue}`, LINE_1, PAL.white);
      if (blink) drawTextCentered(ctx, free ? 'CLICK TO GO ON' : 'INSERT COIN', LINE_2, PAL.yellow);
      drawTextCentered(ctx, 'P TO STOP', 28, PAL.grey);
    } else if (play?.phase === 'intro') {
      drawTextCentered(ctx, `${two ? `${player}  ` : ''}ROUND ${play.round}`, LINE_1, PAL.white);
      if (play.phaseFrames >= INTRO.round) drawTextCentered(ctx, 'READY', LINE_2, PAL.white);
    } else if (play?.phase === 'playing' && !play.launched) {
      drawTextCentered(ctx, 'CLICK OR SPACE', LINE_1, PAL.white);
      drawTextCentered(ctx, 'TO LAUNCH', LINE_2, PAL.white);
    }
    if (this.noticeFrames > 0) drawTextCentered(ctx, this.notice, NOTICE_ROW, PAL.yellow);
  }

  /** Dev builds: drop a capsule in the middle, in place of any that is falling. */
  dropCapsule(kind: CapsuleKind): void {
    const { play, mode } = this.flow;
    if (mode !== 'play' || play?.phase !== 'playing' || play.boss) return;
    play.capsule = new Capsule(kind, SCREEN_W / 2 - CAPSULE.w / 2, 140);
    this.flow.test = true;
  }

  /** Dev builds: go straight to the next round. From the boss, one more hit defeats it. */
  skipRound(): void {
    const { play, mode } = this.flow;
    if (mode !== 'play' || !play || play.phase === 'won') return;
    this.flow.test = true;
    if (play.boss) play.boss.hits = BOSS.hits - 1;
    else play.startRound(play.round + 1);
  }

  /** Dev builds: look at the next background. */
  nextBackground(): void {
    this.backgroundOffset = (this.backgroundOffset + 1) % BACKGROUNDS;
  }
}
