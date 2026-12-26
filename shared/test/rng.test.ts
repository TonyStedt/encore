import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../src/rng.ts';

// Demos and scenery depend on these exact numbers.
test('the same seed always gives the same numbers', () => {
  const rolls = (seed: number) => {
    const rng = new Rng(seed);
    return Array.from({ length: 6 }, () => rng.int(1000));
  };
  assert.deepEqual(rolls(0x5eed1981), [456, 830, 788, 584, 74, 990]);
  assert.deepEqual(rolls(0x5eed1986), [672, 537, 850, 488, 229, 828]);
});

test('range includes both ends and nothing outside', () => {
  const rng = new Rng(1);
  const seen = new Set(Array.from({ length: 500 }, () => rng.range(3, 6)));
  assert.deepEqual([...seen].sort(), [3, 4, 5, 6]);
});
