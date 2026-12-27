import { CAPSULE, NOTICE_FRAMES, SCREEN_W } from './core/config.ts';
import type { Input } from './core/input.ts';
import { Capsule, type CapsuleKind } from './entities/capsules.ts';
import { BACKGROUNDS } from './gfx/background.ts';
import { drawBricks, drawBrickShadows } from './gfx/bricks.ts';
import { capsuleSprite } from './gfx/capsules.ts';
import { drawExit, drawShadow, Field } from './gfx/field.ts';
import { drawTextCentered } from './gfx/font.ts';
import { PAL } from './gfx/palette.ts';
import { drawSprite, type Sprite } from './gfx/sprite.ts';
import { craftSprite, sprites } from './gfx/sprites.ts';
import { drawWreck } from './gfx/wreck.ts';
import { Play } from './play.ts';
import { drawHud } from './ui/hud.ts';

/** The clock picks which capsules will come. Everything after that is reproducible. */
const newPlay = () => new Play(Date.now());

/** The machine around the playfield: pausing, messages and drawing. */
export class Game {
  play = newPlay();
  paused = false;

  private readonly input: Input;
  private readonly field = new Field();
  /** Dev builds: how many backgrounds ahead of the round's own. */
  private backgroundOffset = 0;
  /** Best score since the page was opened. */
  private highScore = 0;
  private frame = 0;
  private sensitivity: number;
  private noticeFrames = 0;

  constructor(input: Input) {
    this.input = input;
    this.sensitivity = input.sensitivity;
  }

  update(): void {
    const { input } = this;
    input.poll();
    this.frame++;
    if (this.noticeFrames > 0) this.noticeFrames--;
    if (input.sensitivity !== this.sensitivity) {
      this.sensitivity = input.sensitivity;
      this.noticeFrames = NOTICE_FRAMES;
    }

    if (this.paused) {
      // The press that resumes the game does nothing else.
      if (input.pressed('pause') || input.pressed('fire')) this.paused = false;
      return;
    }
    if (input.pressed('pause') || input.released) {
      this.paused = true;
      return;
    }
    if (this.play.phase === 'over') {
      if (input.pressed('fire')) this.play = newPlay();
      return;
    }
    this.play.update(input);
    this.highScore = Math.max(this.highScore, this.play.score);
  }

  render(ctx: CanvasRenderingContext2D): void {
    const { play } = this;
    const { craft, capsule } = play;
    const bricks = play.bricks.standing;
    ctx.fillStyle = PAL.black;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    const craftNow = craftSprite(craft, this.frame);
    const things: [Sprite, number, number][] = [];
    if (play.phase !== 'wreck' && play.phase !== 'over') things.push([craftNow, craft.x, craft.y]);
    for (const beam of play.beams.flying) things.push([sprites.beam, beam.x, beam.y]);
    if (capsule) things.push([capsuleSprite(capsule.kind, capsule.age), capsule.x, capsule.y]);
    for (const ball of play.balls) things.push([sprites.ball, ball.x, ball.y]);

    this.field.setBackground((play.layout.background + this.backgroundOffset) % BACKGROUNDS);
    this.field.drawGround(ctx, (layer) => {
      drawBrickShadows(layer, bricks);
      for (const [sprite, x, y] of things) drawShadow(layer, sprite, x, y);
    });
    if (play.phase === 'wreck') drawWreck(ctx, craftNow, craft.x, craft.y, play.phaseFrames);
    this.field.drawWalls(ctx);
    if (play.exitFrames !== null) drawExit(ctx, play.exitFrames);
    drawBricks(ctx, bricks);
    for (const [sprite, x, y] of things) drawSprite(ctx, sprite, x, y);
    drawHud(ctx, { score: play.score, highScore: this.highScore, reserve: play.reserve });

    if (this.paused) {
      drawTextCentered(ctx, 'PAUSED', 17, PAL.white);
      drawTextCentered(ctx, 'CLICK TO GO ON', 19, PAL.yellow);
    } else if (play.phase === 'over') {
      drawTextCentered(ctx, 'GAME OVER', 18, PAL.white);
      drawTextCentered(ctx, 'CLICK TO PLAY AGAIN', 20, PAL.yellow);
    } else if (!play.launched) {
      drawTextCentered(ctx, 'CLICK OR SPACE', 18, PAL.white);
      drawTextCentered(ctx, 'TO LAUNCH', 20, PAL.white);
    }
    if (this.noticeFrames > 0) drawTextCentered(ctx, `MOUSE ${this.sensitivity}%`, 23, PAL.yellow);
  }

  /** Dev builds: drop a capsule in the middle, in place of any that is falling. */
  dropCapsule(kind: CapsuleKind): void {
    if (this.play.phase === 'playing') this.play.capsule = new Capsule(kind, SCREEN_W / 2 - CAPSULE.w / 2, 140);
  }

  /** Dev builds: look at the next background. */
  nextBackground(): void {
    this.backgroundOffset = (this.backgroundOffset + 1) % BACKGROUNDS;
  }
}
