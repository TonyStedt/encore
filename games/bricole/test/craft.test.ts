import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELD, KEYS } from '../src/core/config.ts';
import { type Controls, keySpeed } from '../src/core/input.ts';
import { Craft } from '../src/entities/craft.ts';

const controls = (move: number, aim: number | null = null): Controls => ({ move, aim, pressed: () => false });

test('the craft moves exactly as far as the controls say, and stops at the walls', () => {
  const craft = new Craft();
  const start = craft.x;
  craft.update(controls(7.5));
  assert.equal(craft.x, start + 7.5);
  craft.update(controls(-1000));
  assert.equal(craft.x, FIELD.left);
  craft.update(controls(1000));
  assert.equal(craft.x + craft.w, FIELD.right);
});

test('the craft centres on the cursor', () => {
  const craft = new Craft();
  craft.update(controls(0, 120));
  assert.equal(craft.middle, 120);
});

test('keys start slowly and build up to full speed', () => {
  assert.equal(keySpeed(0, false), KEYS.start);
  assert.ok(keySpeed(KEYS.ramp / 2, false) < KEYS.max);
  assert.equal(keySpeed(KEYS.ramp, false), KEYS.max);
  assert.equal(keySpeed(100, false), KEYS.max);
  assert.equal(keySpeed(100, true), KEYS.slow);
});
