import { BALL, CRAFT, FIELD, SCREEN_H } from '../core/config.ts';
import type { Obstacle, Strike } from '../world/bricks.ts';
import type { Craft } from './craft.ts';

/** A ball rests on the craft until it is launched, then flies until it falls out at the bottom. */
export class Ball {
  /** Top-left corner. */
  x = 0;
  y = 0;
  resting = true;
  /** It touched the craft during the last update. */
  landed = false;
  speed: number = BALL.minSpeed;
  /** Direction of flight, one unit long. */
  dirX = 0;
  dirY = 0;

  /** While resting: from the craft's middle to its own. */
  private offset: number = BALL.restOffset;
  private restFrames = 0;
  private bounces = 0;
  /** Bounces since it last broke a brick or touched the craft. */
  private idleBounces = 0;
  private touchedTop = false;

  constructor(craft: Craft) {
    this.rest(craft);
  }

  get lost(): boolean {
    return this.y >= SCREEN_H;
  }

  /** Call after the craft has moved. */
  update(craft: Craft, obstacle: Obstacle, fire: boolean): void {
    this.landed = false;
    if (this.resting) {
      this.rest(craft);
      this.restFrames++;
      if (!fire && this.restFrames < BALL.autoLaunch) return;
      this.release(craft);
    }
    // Steps of at most 1 px, so that nothing can be passed through.
    const steps = Math.ceil(this.speed);
    const length = this.speed / steps;
    for (let i = 0; i < steps && !this.resting; i++) this.step(craft, obstacle, length);
  }

  /** Go with the craft, without the wait for the launch passing. */
  follow(craft: Craft): void {
    this.rest(craft);
  }

  /** Launch a new or caught ball. */
  release(craft: Craft): void {
    this.resting = false;
    this.aimFrom(craft);
  }

  /** Back to the first speed, to be built up again. */
  slowDown(): void {
    this.speed = BALL.minSpeed;
    this.bounces = 0;
  }

  /** Up again from the bottom of the screen. */
  comeBack(): void {
    this.y = SCREEN_H - BALL.size;
    this.dirY = -Math.abs(this.dirY);
  }

  /** Bounce off something whose middle is at (x, y). It has to be gone afterwards. */
  deflect(x: number, y: number): void {
    const dx = this.x + BALL.size / 2 - x;
    const dy = this.y + BALL.size / 2 - y;
    if (Math.abs(dx) > Math.abs(dy)) this.dirX = Math.sign(dx) * Math.abs(this.dirX);
    else this.dirY = (Math.sign(dy) || 1) * Math.abs(this.dirY);
    this.bounced();
  }

  /** This ball and two like it, one flying flatter and one steeper. */
  divide(): Ball[] {
    const { by, min, max } = BALL.divide;
    const turned = (degrees: number) => {
      const ball: Ball = Object.assign(Object.create(Ball.prototype), this);
      ball.elevation = Math.min(max, Math.max(min, this.elevation + degrees));
      return ball;
    };
    return [this, turned(by), turned(-by)];
  }

  /** Degrees between its direction and horizontal. Setting it keeps left or right, and up or down. */
  private get elevation(): number {
    return (Math.atan2(Math.abs(this.dirY), Math.abs(this.dirX)) * 180) / Math.PI;
  }

  private set elevation(degrees: number) {
    const angle = (degrees * Math.PI) / 180;
    this.dirX = Math.sign(this.dirX) * Math.cos(angle);
    this.dirY = Math.sign(this.dirY) * Math.sin(angle);
  }

  private rest(craft: Craft): void {
    const x = craft.middle + this.offset - BALL.size / 2;
    // Caught on the craft's edge, it could otherwise be pushed into a wall.
    this.x = Math.min(FIELD.right - BALL.size, Math.max(FIELD.left, x));
    this.y = craft.y - BALL.size;
  }

  /**
   * Sideways first, then up or down. A move that would end inside a brick (or the boss) is not made: the ball turns
   * instead. So it is never inside one, and cannot slip between two that meet at a corner.
   */
  private step(craft: Craft, obstacle: Obstacle, length: number): void {
    const x = this.x + this.dirX * length;
    if (x < FIELD.left || x + BALL.size > FIELD.right) {
      this.dirX = -this.dirX;
      this.bounced();
    } else {
      const strike = obstacle.strike(x, this.y, BALL.size);
      if (strike === 'missed') this.x = x;
      else {
        this.dirX = -this.dirX;
        this.bounced(strike);
      }
    }

    const y = this.y + this.dirY * length;
    if (y < FIELD.top) {
      this.dirY = -this.dirY;
      if (!this.touchedTop) this.speed = Math.max(this.speed, BALL.topWallSpeed);
      this.touchedTop = true;
      this.bounced();
    } else {
      const strike = obstacle.strike(this.x, y, BALL.size);
      if (strike === 'missed') this.y = y;
      else {
        this.dirY = -this.dirY;
        this.bounced(strike);
      }
    }

    if (this.dirY > 0 && this.isOn(craft)) {
      this.y = craft.y - BALL.size;
      this.bounced();
      this.idleBounces = 0;
      this.landed = true;
      if (craft.power === 'C') this.stick(craft);
      else this.aimFrom(craft);
    }
  }

  private stick(craft: Craft): void {
    this.resting = true;
    this.restFrames = 0;
    this.offset = this.x + BALL.size / 2 - craft.middle;
  }

  private isOn(craft: Craft): boolean {
    const depth = this.y + BALL.size - craft.y;
    const over = this.x + BALL.size > craft.x && this.x < craft.x + craft.w;
    return over && depth >= 0 && depth <= CRAFT.forgiveness;
  }

  /** Fly up from the craft. Only the place on the craft decides the angle. */
  private aimFrom(craft: Craft): void {
    const offset = this.x + BALL.size / 2 - craft.middle;
    const angle = (BALL.angles[craft.zoneAt(offset)] * Math.PI) / 180;
    const side = Math.sign(offset) || Math.sign(this.dirX) || 1;
    this.dirX = side * Math.cos(angle);
    this.dirY = -Math.sin(angle);
  }

  private bounced(strike: Strike = 'missed'): void {
    this.bounces++;
    if (this.bounces % BALL.bouncesPerStep === 0) {
      this.speed = Math.min(BALL.maxSpeed, this.speed + BALL.speedStep);
    }
    this.idleBounces = strike === 'broke' ? 0 : this.idleBounces + 1;
    if (this.idleBounces >= BALL.loopBounces) {
      this.idleBounces = 0;
      this.leaveLoop();
    }
  }

  /** Turn a little, so that the ball can't go round between gold bricks for ever. */
  private leaveLoop(): void {
    const { by, min, max } = BALL.loopTurn;
    const steeper = this.elevation + by;
    this.elevation = steeper > max ? min : steeper;
  }
}
