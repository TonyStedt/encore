import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FPS, startLoop } from '../src/loop.ts';

const FRAME = 1000 / FPS;

/** Runs the loop with animation frames at the given times and returns the updates in each. */
function updatesAt(times: readonly number[]): number[] {
  let next: ((now: number) => void) | null = null;
  globalThis.requestAnimationFrame = (callback) => ((next = callback), 1);
  globalThis.cancelAnimationFrame = () => (next = null);
  let updates = 0;
  let renders = 0;
  const stop = startLoop({ update: () => updates++, render: () => renders++ });
  const counts = times.map((time) => {
    const before = updates;
    next?.(time);
    return updates - before;
  });
  assert.equal(renders, times.length);
  stop();
  assert.equal(next, null);
  return counts;
}

test('a 60 Hz display gets one update per frame, even when it jitters', () => {
  const times = Array.from({ length: 60 }, (_, i) => 100 + i * FRAME + (i % 2) * 0.8);
  assert.deepEqual(updatesAt(times), [0, ...Array.from({ length: 59 }, () => 1)]);
});

test('the simulation runs at 60 Hz on a 144 Hz display', () => {
  const total = updatesAt(Array.from({ length: 145 }, (_, i) => (i * 1000) / 144)).reduce((a, b) => a + b);
  assert.ok(Math.abs(total - 60) <= 1, `${total} updates in a second`);
});

test('a long pause is not caught up in full', () => {
  const [, updates] = updatesAt([0, 60_000]);
  assert.equal(updates, 15);
});
