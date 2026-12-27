import { type EffectName, EFFECTS } from './effects.ts';
import { playTune, type TuneName, TUNES } from './tunes.ts';

export type SoundName = EffectName | TuneName;

/** What the game needs. */
export interface Sounds {
  play(name: SoundName): void;
  /** Cut off the tune that is playing, if any. */
  stopTune(): void;
  /** Hold everything, and let it go on from the same place. */
  setPaused(paused: boolean): void;
  /** Returns whether the sound is now off. */
  toggleMute(): boolean;
}

const VOLUME = 0.45;
/** The same sound doesn't start again within this time (s). Two bricks at once make one sound. */
const MIN_GAP = 0.03;
const MUTE_KEY = 'bricole.muted';

/**
 * Browsers allow sound only after a key press or a click, so that is when it starts. Until then, and
 * while muted, sounds are skipped.
 */
export class AudioEngine implements Sounds {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  /** The tune has a volume of its own, so that it can be cut off. */
  private tune: GainNode | null = null;
  private muted = readMuted();
  private paused = false;
  private readonly lastPlayed = new Map<SoundName, number>();

  constructor() {
    const unlock = () => this.unlock();
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
    document.addEventListener('visibilitychange', () => this.settle());
  }

  play(name: SoundName): void {
    const { ctx, out } = this;
    if (!ctx || !out || this.muted) return;
    const t = ctx.currentTime;
    if (t - (this.lastPlayed.get(name) ?? -1) < MIN_GAP) return;
    this.lastPlayed.set(name, t);
    if (isTune(name)) {
      this.stopTune();
      this.tune = new GainNode(ctx);
      this.tune.connect(out);
      playTune({ ctx, out: this.tune, t }, TUNES[name]);
    } else {
      EFFECTS[name]({ ctx, out, t });
    }
  }

  stopTune(): void {
    this.tune?.disconnect();
    this.tune = null;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.settle();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.out) this.out.gain.value = this.muted ? 0 : VOLUME;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // Storage is full or blocked: the setting lasts until the page is closed.
    }
    return this.muted;
  }

  private unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.out = new GainNode(this.ctx, { gain: this.muted ? 0 : VOLUME });
      this.out.connect(this.ctx.destination);
    }
    this.settle();
  }

  /** Run or hold the audio clock. */
  private settle(): void {
    if (!this.ctx) return;
    const hold = this.paused || document.hidden;
    if (hold && this.ctx.state === 'running') void this.ctx.suspend();
    if (!hold && this.ctx.state !== 'running') void this.ctx.resume();
  }
}

function isTune(name: SoundName): name is TuneName {
  return name in TUNES;
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}
