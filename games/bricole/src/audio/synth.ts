/**
 * The sound chip: square waves and noise with simple envelopes, as in the mid-80s. Everything is
 * scheduled on a BaseAudioContext, so that it can also be rendered offline and measured.
 */

/** Where and when a sound plays. */
export interface Voice {
  readonly ctx: BaseAudioContext;
  readonly out: AudioNode;
  /** Start, in ctx seconds. */
  readonly t: number;
}

/** MIDI note number to Hz. 69 is A4, 440 Hz. */
export const hz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

/** Exponential ramps can't reach 0. */
const SILENT = 0.0001;

interface Shape {
  /** Seconds, the fading included. */
  readonly dur: number;
  /** Loudest gain. */
  readonly vol: number;
  /** Seconds after the voice's start. */
  readonly at?: number;
  /** Part of `dur` at full volume, before it fades. */
  readonly hold?: number;
}

/** A square wave, sliding from one pitch to another if `to` is given. Pitches in Hz. */
export function tone(v: Voice, o: Shape & { readonly from: number; readonly to?: number }): void {
  const t = v.t + (o.at ?? 0);
  const osc = v.ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(o.from, t);
  if (o.to !== undefined) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  osc.connect(envelope(v, t, o));
  osc.start(t);
  osc.stop(t + o.dur + 0.02);
}

/** Noise below a frequency that slides from `from` to `to`, in Hz. */
export function noise(v: Voice, o: Shape & { readonly from: number; readonly to: number }): void {
  const t = v.t + (o.at ?? 0);
  const source = v.ctx.createBufferSource();
  source.buffer = noiseBuffer(v.ctx);
  source.loop = true;
  const filter = v.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(o.from, t);
  filter.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  source.connect(filter).connect(envelope(v, t, o));
  source.start(t);
  source.stop(t + o.dur + 0.02);
}

/** Notes one after another, each `step` seconds long. */
export function run(v: Voice, notes: readonly number[], o: { step: number; vol: number; at?: number }): void {
  notes.forEach((note, i) => tone(v, { from: hz(note), dur: o.step, vol: o.vol, at: (o.at ?? 0) + i * o.step, hold: 0.6 }));
}

function envelope({ ctx, out }: Voice, t: number, { dur, vol, hold = 0 }: Shape): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(SILENT, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.003);
  if (hold > 0) gain.gain.setValueAtTime(vol, t + Math.max(0.004, dur * hold));
  gain.gain.exponentialRampToValueAtTime(SILENT, t + dur);
  gain.connect(out);
  return gain;
}

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** One second of noise per context, the same every time. */
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 1986;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = seed / 2147483648 - 1;
    }
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}
