import { BALL, FIELD } from '../core/config.ts';
import type { Action, Controls } from '../core/input.ts';
import type { Ball } from '../entities/ball.ts';
import type { Play } from '../play.ts';

/** Where on the craft it takes the ball, in px from the middle. A new one for each landing. */
const PLACES = [-9, 5, 13, -4, 8, -12];
const MAX_MOVE = 4;

/** Plays the demo. It always does the same thing in the same game. */
export class Autopilot implements Controls {
  move = 0;
  readonly aim = null;
  private fire = false;
  private frame = 0;
  private landings = 0;

  pressed(action: Action): boolean {
    return action === 'fire' && this.fire;
  }

  /** Decide what to do in the next frame. */
  think({ craft, balls, capsule }: Play): void {
    this.frame++;
    // Launches after a while, and shoots now and then when it has the laser.
    this.fire = this.frame % 20 === 0;
    if (balls.some((ball) => ball.landed)) this.landings++;

    const falling = balls.filter((ball) => !ball.resting && ball.dirY > 0).sort((a, b) => b.y - a.y)[0];
    const landsIn = falling ? (craft.y - falling.y) / (falling.dirY * falling.speed) : Infinity;
    let target = craft.middle;
    if (falling && landsIn < 60) target = landing(falling, craft.y) - PLACES[this.landings % PLACES.length];
    else if (capsule) target = capsule.x + 8;
    else if (balls.length > 0 && !balls[0].resting) target = balls[0].x;
    this.move = Math.min(MAX_MOVE, Math.max(-MAX_MOVE, (target - craft.middle) * 0.25));
  }
}

/** Where the ball's middle comes down, with bounces off the walls but not off bricks. */
function landing(ball: Ball, y: number): number {
  const width = FIELD.right - FIELD.left - BALL.size;
  const straight = ball.x - FIELD.left + (ball.dirX / ball.dirY) * (y - BALL.size - ball.y);
  const folded = ((straight % (2 * width)) + 2 * width) % (2 * width);
  return FIELD.left + BALL.size / 2 + (folded > width ? 2 * width - folded : folded);
}
