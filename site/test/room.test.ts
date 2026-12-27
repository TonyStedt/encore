import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCabinet, FLOATS, OUTLINE, triangulate } from '../src/room/cabinet.ts';
import { Turntable } from '../src/room/turntable.ts';

test('a few games stand in an arc with ends', () => {
  const table = new Turntable(3);
  assert.equal(table.wraps, false);
  assert.equal(table.at(-1), 0);
  assert.equal(table.at(3), 2);
  assert.equal(table.offset(2, 0), 2);
});

test('nine games or more go all the way round', () => {
  assert.equal(new Turntable(8).wraps, false);
  for (const count of [9, 10, 24]) {
    const table = new Turntable(count);
    assert.equal(table.wraps, true);
    assert.equal(table.at(-1), count - 1);
    assert.equal(table.at(count), 0);
    assert.equal(table.offset(count - 1, 0), -1);
    assert.ok(table.radius(1) >= new Turntable(9).radius(1));
  }
});

test('a single game works', () => {
  const table = new Turntable(1);
  assert.equal(table.at(1), 0);
  assert.equal(table.at(-1), 0);
  assert.ok(Number.isFinite(table.radius(1)));
});

test('the side panel is covered exactly by its triangles', () => {
  const area = (points: readonly (readonly [number, number])[]) =>
    points.reduce((sum, [x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      return sum + (x * ny - nx * y) / 2;
    }, 0);
  const faces = triangulate(OUTLINE);
  assert.equal(faces.length, OUTLINE.length - 2);
  const covered = faces.reduce((sum, face) => sum + area(face.map((i) => OUTLINE[i])), 0);
  assert.ok(Math.abs(covered - area(OUTLINE)) < 1e-9);
});

test('the cabinet is whole triangles of finite numbers', () => {
  const data = buildCabinet();
  assert.equal(data.length % (FLOATS * 3), 0);
  assert.ok(data.every(Number.isFinite));
});
