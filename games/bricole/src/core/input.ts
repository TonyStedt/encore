import { KEYS, MOUSE, PAD } from './config.ts';

export type Action = 'fire' | 'pause' | 'mute' | 'start' | 'start2' | 'coin';
type Key = Action | 'left' | 'right' | 'slow';

/** What the game reads each frame. The demo's autopilot implements this too. */
export interface Controls {
  /** Sideways movement this frame, in px. */
  readonly move: number;
  /** Where the craft's middle should be, when the mouse points at a place. Null: use `move`. */
  readonly aim: number | null;
  /** Went from released to held this frame. */
  pressed(action: Action): boolean;
}

/** The same, with what the screens around the game need. */
export interface MenuControls extends Controls {
  /** -1 or 1 while a direction key is held, else 0. */
  readonly held: number;
  /** The mouse was released since the last frame, by Esc or by leaving the window. */
  readonly released: boolean;
}

/** Keyboard bindings, by KeyboardEvent.code. */
const KEYMAP: Record<string, Key> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ShiftLeft: 'slow',
  ShiftRight: 'slow',
  Space: 'fire',
  KeyP: 'pause',
  KeyM: 'mute',
  Enter: 'start',
  NumpadEnter: 'start',
  Digit1: 'start',
  Digit2: 'start2',
  Digit5: 'coin',
  KeyC: 'coin',
  Escape: 'pause',
};

/** Standard-mapping gamepad buttons. */
const PAD_BUTTONS: Partial<Record<number, readonly Key[]>> = {
  0: ['fire'],
  3: ['start2'],
  8: ['coin'],
  9: ['start', 'pause'],
  14: ['left'],
  15: ['right'],
};

const SENSITIVITY_KEY = 'bricole.sensitivity';
/** Esc releases the mouse, and some browsers also report the key. Within this time it is the same press. */
const ESC_ECHO_MS = 300;

/**
 * Collects mouse, keyboard and gamepad. Call poll() once per simulation frame.
 *
 * A click fires and captures the mouse (pointer lock), after which it works like the original's
 * knob. Until then, or if the browser refuses, the craft goes to where the cursor is.
 */
export class Input implements MenuControls {
  move = 0;
  aim: number | null = null;
  held = 0;
  released = false;
  /** Percent. */
  sensitivity = readSensitivity();

  private readonly keys = new Set<Key>();
  /** Pressed since the last poll, so taps shorter than a frame still count. */
  private readonly taps = new Set<Key>();
  private current = new Set<Key>();
  private previous = new Set<Key>();
  private heldFrames = 0;

  private mouseMove = 0;
  private mouseAim: number | null = null;
  private locked = false;
  private pendingRelease = false;
  private releasedAt = -Infinity;

  /** `toLogicalX` turns a position in the window into one on the game's screen. */
  constructor(canvas: HTMLCanvasElement, toLogicalX: (clientX: number) => number) {
    this.listenToKeys();
    this.listenToMouse(canvas, toLogicalX);
  }

  poll(): void {
    const next = new Set([...this.keys, ...this.taps]);
    this.taps.clear();
    const stick = readPad(next);
    this.previous = this.current;
    this.current = next;

    const direction = (next.has('right') ? 1 : 0) - (next.has('left') ? 1 : 0);
    this.heldFrames = direction !== 0 && direction === this.held ? this.heldFrames + 1 : 0;
    this.held = direction;

    this.move = this.mouseMove + direction * keySpeed(this.heldFrames, next.has('slow')) + stick * PAD.max;
    this.aim = this.mouseAim;
    this.released = this.pendingRelease;
    this.mouseMove = 0;
    this.mouseAim = null;
    this.pendingRelease = false;
  }

  pressed(action: Action): boolean {
    return this.current.has(action) && !this.previous.has(action);
  }

  /** Give the cursor back when the game is over. */
  freeMouse(): void {
    if (this.locked) document.exitPointerLock();
  }

  private listenToKeys(): void {
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // By character: the keys for + and - sit in different places on different keyboards.
      if (e.key === '+' || e.key === '=') this.changeSensitivity(MOUSE.step);
      if (e.key === '-') this.changeSensitivity(-MOUSE.step);

      const key = KEYMAP[e.code];
      if (!key) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Escape' && performance.now() - this.releasedAt < ESC_ECHO_MS) return;
      this.keys.add(key);
      this.taps.add(key);
    });
    window.addEventListener('keyup', (e) => {
      const key = KEYMAP[e.code];
      if (key) this.keys.delete(key);
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  private listenToMouse(canvas: HTMLCanvasElement, toLogicalX: (clientX: number) => number): void {
    window.addEventListener('mousemove', (e) => {
      if (this.locked) this.mouseMove += (e.movementX * MOUSE.scale * this.sensitivity) / 100;
      else this.mouseAim = toLogicalX(e.clientX);
    });
    window.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.taps.add('fire');
      // Refused, for instance right after Esc: the cursor steers instead, and the next click asks again.
      if (!this.locked) Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    });
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas;
      if (this.locked && !locked) {
        this.pendingRelease = true;
        this.releasedAt = performance.now();
      }
      this.locked = locked;
      this.mouseAim = null;
    });
  }

  private changeSensitivity(by: number): void {
    this.sensitivity = clampSensitivity(this.sensitivity + by);
    try {
      localStorage.setItem(SENSITIVITY_KEY, String(this.sensitivity));
    } catch {
      // Storage is full or blocked: the setting lasts until the page is closed.
    }
  }
}

/** Speed of the craft after a direction key has been held for `frames` frames, in px per frame. */
export function keySpeed(frames: number, slow: boolean): number {
  if (slow) return KEYS.slow;
  return KEYS.start + (KEYS.max - KEYS.start) * Math.min(frames / KEYS.ramp, 1);
}

/** Adds held buttons to `into` and returns the stick, -1 to 1. */
function readPad(into: Set<Key>): number {
  let stick = 0;
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (!pad) continue;
    pad.buttons.forEach((button, i) => {
      if (button.pressed) for (const key of PAD_BUTTONS[i] ?? []) into.add(key);
    });
    const x = pad.axes[0] ?? 0;
    // Starts from zero at the edge of the dead zone, so small movements are possible.
    if (Math.abs(x) > PAD.deadzone) stick = (Math.sign(x) * (Math.abs(x) - PAD.deadzone)) / (1 - PAD.deadzone);
  }
  return stick;
}

function readSensitivity(): number {
  try {
    return clampSensitivity(Number(localStorage.getItem(SENSITIVITY_KEY)) || MOUSE.standard);
  } catch {
    return MOUSE.standard;
  }
}

function clampSensitivity(percent: number): number {
  return Math.min(MOUSE.max, Math.max(MOUSE.min, percent));
}
