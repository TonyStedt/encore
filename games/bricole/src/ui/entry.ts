import { ENTRY } from '../core/config.ts';
import type { MenuControls } from '../core/input.ts';

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Three initials. The craft moves below a row of letters, and fire takes the one above it. */
export class InitialsEntry {
  initials = '';
  /** Middle of the craft, in px from the left end of the row. */
  position = ENTRY.letterW / 2;
  frames = 0;
  private heldFrames = 0;

  get letter(): number {
    return Math.floor(this.position / ENTRY.letterW);
  }

  get secondsLeft(): number {
    return Math.ceil((ENTRY.frames - this.frames) / 60);
  }

  get done(): boolean {
    return this.initials.length === 3;
  }

  update(controls: MenuControls): void {
    if (this.done) return;
    this.frames++;
    this.steer(controls);
    // Presses meant for the game that just ended don't count.
    if (controls.pressed('fire') && this.frames > ENTRY.guard) this.initials += LETTERS[this.letter];
    if (this.frames >= ENTRY.frames) this.initials = this.initials.padEnd(3, LETTERS[this.letter]);
  }

  private steer({ held, aim, move }: MenuControls): void {
    this.heldFrames = held === 0 ? 0 : this.heldFrames + 1;
    if (held !== 0) {
      // Keys go a letter at a time.
      const repeats = this.heldFrames - ENTRY.repeatAfter;
      if (this.heldFrames === 1 || (repeats >= 0 && repeats % ENTRY.repeatEvery === 0)) {
        this.position = (this.letter + held + 0.5) * ENTRY.letterW;
      }
    } else {
      this.position = (aim === null ? this.position : aim - ENTRY.x) + move;
    }
    const half = ENTRY.letterW / 2;
    this.position = Math.min(LETTERS.length * ENTRY.letterW - half, Math.max(half, this.position));
  }
}
