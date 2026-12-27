import { BALL, BEAM, BOSS, BRICK, CAPSULE, CRAFT, ENEMY, SCREEN_W, SHOT } from '../core/config.ts';
import type { Action, MenuControls } from '../core/input.ts';
import type { Ball } from '../entities/ball.ts';
import { Capsule, CAPSULE_KINDS, type CapsuleKind } from '../entities/capsules.ts';
import type { Flow } from '../flow.ts';
import type { Game } from '../game.ts';
import { PAL } from '../gfx/palette.ts';
import type { Play } from '../play.ts';
import { HALF_WIDTHS } from '../world/mask-shape.ts';
import { BOSS_ROUND } from '../world/rounds/index.ts';

/** Rounds per press with Shift held. */
const FAR = 5;
const KEYS_HELP = [
  'F1 close',
  'F2 no lost craft',
  'F4 hitboxes',
  'N  next round',
  'B  previous round',
  `   Shift: ${FAR} rounds`,
  'G  next background',
  ...CAPSULE_KINDS.map((kind, i) => `${i + 1}  capsule ${kind}`),
];

/**
 * Developer overlay, in dev builds only. The panel stands beside the game, so that it hides nothing.
 * F1, F2 and F4 always work, the other keys only while the panel is open.
 */
export class DebugOverlay {
  panel = false;
  hitboxes = false;

  private readonly game: Game;
  private readonly element = document.createElement('pre');

  // Per second of real time: frames drawn, updates, and the work behind them.
  private since = performance.now();
  private renders = 0;
  private updates = 0;
  private busy = 0;
  private began = 0;
  private stats = 'fps --';

  constructor(game: Game) {
    this.game = game;
    this.element.style.cssText =
      `position:fixed;left:0;top:0;margin:0;padding:8px;font:12px/1.5 ui-monospace,monospace;` +
      `color:${PAL.silver};background:rgba(0,0,0,.7);pointer-events:none`;
    this.element.hidden = true;
    document.body.append(this.element);
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !this.press(e)) return;
      // The browser has its own uses for the F keys.
      e.preventDefault();
    });
  }

  /** Call around each update and each render, to measure the work they do. */
  begin(): void {
    this.began = performance.now();
  }

  end(what: 'updates' | 'renders'): void {
    const now = performance.now();
    this.busy += now - this.began;
    this[what]++;
    const elapsed = now - this.since;
    if (elapsed < 1000) return;
    const rate = (n: number) => Math.round((n * 1000) / elapsed);
    this.stats = `fps ${rate(this.renders)}\nupdates ${rate(this.updates)}\nwork ${(this.busy / this.renders || 0).toFixed(1)} ms/frame`;
    this.since = now;
    this.renders = this.updates = this.busy = 0;
  }

  /** Call after the game has been drawn. */
  render(ctx: CanvasRenderingContext2D): void {
    const { flow } = this.game;
    if (this.hitboxes && flow.play && flow.play.phase !== 'won') drawHitboxes(ctx, flow.play);
    this.element.hidden = !this.panel;
    if (!this.panel) return;
    const text = [
      this.stats,
      '',
      ...describe(flow),
      '',
      `no lost craft ${flow.safe ? 'ON' : 'off'}`,
      `hitboxes      ${this.hitboxes ? 'ON' : 'off'}`,
      ...(flow.test ? ['TEST: not shared'] : []),
      '',
      ...KEYS_HELP,
    ].join('\n');
    if (text !== this.element.textContent) this.element.textContent = text;
  }

  /** Returns whether the key means something here. */
  private press({ code, repeat, shiftKey }: KeyboardEvent): boolean {
    const { flow } = this.game;
    const capsule = this.panel && flow.mode === 'play' ? CAPSULE_KINDS[Number(/^Digit(\d)$/.exec(code)?.[1]) - 1] : undefined;
    const letter = this.panel && ['KeyN', 'KeyB', 'KeyG'].includes(code);
    if (!['F1', 'F2', 'F4'].includes(code) && !capsule && !letter) return false;
    if (repeat) return true;
    if (code === 'F1') this.panel = !this.panel;
    else if (code === 'F2') flow.safe = !flow.safe;
    else if (code === 'F4') this.hitboxes = !this.hitboxes;
    else if (code === 'KeyG') this.game.nextBackground();
    else if (capsule) dropCapsule(flow, capsule);
    else jump(flow, (code === 'KeyN' ? 1 : -1) * (shiftKey ? FAR : 1));
    return true;
  }
}

/** Drop a capsule in the middle, in place of any that is falling. */
export function dropCapsule(flow: Flow, kind: CapsuleKind): void {
  const { play, mode } = flow;
  if (mode !== 'play' || play?.phase !== 'playing' || play.boss) return;
  play.capsule = new Capsule(kind, SCREEN_W / 2 - CAPSULE.w / 2, 140);
  flow.test = true;
}

/** Move this many rounds. While nobody plays, start a game. At the boss, forward means that one more hit defeats it. */
export function jump(flow: Flow, by: number): void {
  if (flow.attract) flow.update(pressing('start'));
  if (flow.mode === 'story') {
    flow.update(pressing('start'));
    flow.test = true;
    return;
  }
  const { play } = flow;
  if (flow.mode !== 'play' || !play || play.phase === 'crumble' || play.phase === 'won') return;
  flow.test = true;
  if (play.boss && by > 0) play.boss.hits = BOSS.hits - 1;
  else play.startRound(Math.min(BOSS_ROUND, Math.max(1, play.round + by)));
}

const pressing = (action: Action): MenuControls => ({ move: 0, aim: null, held: 0, released: false, pressed: (a) => a === action });

function describe({ mode, play }: Flow): string[] {
  if (!play) return [mode];
  const { craft, capsule, boss } = play;
  const left = play.bricks.standing.filter(({ kind }) => kind !== 'X').length;
  return [
    `${mode}, ${play.phase}`,
    `round ${play.round}  ${boss ? `hits ${boss.hits}/${BOSS.hits}` : `bricks ${left}`}`,
    `power ${craft.power ?? '-'}  width ${craft.w}`,
    `capsule ${capsule?.kind ?? '-'}`,
    boss ? `shots ${boss.shots.length}` : `enemies ${play.enemies.flying.length}`,
    ...play.balls.map(ballLine),
  ];
}

/** Speed in px per frame, degrees above or below horizontal, and which way. */
export function ballLine(ball: Ball): string {
  if (ball.resting) return `ball ${ball.speed.toFixed(2)}  resting`;
  const angle = Math.round((Math.atan2(Math.abs(ball.dirY), Math.abs(ball.dirX)) * 180) / Math.PI);
  const arrow = ball.dirY < 0 ? (ball.dirX < 0 ? '↖' : '↗') : ball.dirX < 0 ? '↙' : '↘';
  return `ball ${ball.speed.toFixed(2)}  ${angle}° ${arrow}`;
}

function drawHitboxes(ctx: CanvasRenderingContext2D, play: Play): void {
  const { craft, capsule, boss } = play;
  const box = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.floor(x) + 0.5, Math.floor(y) + 0.5, w - 1, h - 1);
  };
  for (const { x, y } of play.bricks.standing) box(PAL.white, x, y, BRICK.w, BRICK.h);
  if (boss && play.phase !== 'crumble') {
    ctx.fillStyle = PAL.white;
    HALF_WIDTHS.forEach((half, row) => {
      ctx.fillRect(boss.x + BOSS.w / 2 - half, boss.y + row, 1, 1);
      ctx.fillRect(boss.x + BOSS.w / 2 + half - 1, boss.y + row, 1, 1);
    });
    for (const { x, y } of boss.shots) box(PAL.red, x, y, SHOT.size, SHOT.size);
  }
  for (const { x, y } of play.enemies.flying) box(PAL.red, x, y, ENEMY.size, ENEMY.size);
  for (const { x, y } of play.beams.flying) box(PAL.yellow, x, y, BEAM.w, BEAM.h);
  if (capsule) box(PAL.cyan, capsule.x, capsule.y, CAPSULE.w, CAPSULE.h);
  for (const { x, y } of play.balls) box(PAL.yellow, x, y, BALL.size, BALL.size);

  if (play.phase === 'wreck' || play.phase === 'over') return;
  box(PAL.cyan, craft.x, craft.y, craft.w, craft.h);
  // Where the angle changes, and how far down the ball is still saved.
  const inner = craft.w / 2 - CRAFT.end;
  ctx.fillStyle = PAL.yellow;
  for (const offset of [-inner, -inner / 2, inner / 2, inner]) {
    ctx.fillRect(Math.floor(craft.middle + offset), craft.y - 3, 1, craft.h + 3);
  }
  ctx.fillStyle = PAL.red;
  ctx.fillRect(Math.floor(craft.x), craft.y + CRAFT.forgiveness, craft.w, 1);
}
