import { ENEMY_KINDS, type EnemyKind } from '../world/rounds/types.ts';
import { PAL } from './palette.ts';
import { buildSprite, type Sprite } from './sprite.ts';

/**
 * The enemies are small solids, drawn once per frame of their spin when the game starts. Each one is
 * a cloud of points on its surface; of those that land on the same pixel, the nearest one shows.
 */
const SIZE = 16;
export const SPIN_FRAMES = 16;

type Vector = readonly [number, number, number];

interface Point {
  readonly at: Vector;
  /** Which way the surface faces there. Any length. */
  readonly normal: Vector;
  /** Which of the two colours. */
  readonly color: 0 | 1;
}

interface Solid {
  /** Light, face and dark of each colour. */
  readonly tones: readonly [Tones, Tones];
  /** `turn` goes from 0 to 1 over one spin. */
  points(turn: number): Point[];
}

type Tones = readonly [string, string, string];

/** Towards the light: up, left and near. */
const LIGHT: Vector = [-0.5, -0.65, 0.57];
const TAU = 2 * Math.PI;
const steps = (n: number) => Array.from({ length: n }, (_, i) => i / n);

const top: Solid = {
  tones: [[PAL.ember, PAL.red, PAL.darkRed], [PAL.white, PAL.silver, PAL.steel]],
  points(turn) {
    /** Radius at each height, from the peg to the point. */
    const profile = [[-7, 0.8], [-4.5, 0.9], [-4, 3], [-2, 6.4], [0, 6.8], [2.5, 4.4], [5, 2], [7, 0.3]] as const;
    return steps(60).flatMap((v) => {
      const y = -7 + 14 * v;
      const i = Math.max(1, profile.findIndex(([height]) => height >= y));
      const [y0, r0] = profile[i - 1];
      const [y1, r1] = profile[i];
      const r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
      const slope = (r1 - r0) / (y1 - y0);
      return steps(72).map((u): Point => {
        const a = u * TAU;
        const normal: Vector = [Math.cos(a), -slope, Math.sin(a)];
        // Two stripes each way round, so half a turn looks like a whole one.
        const color = Math.floor((u + turn / 2) * 4) % 2 === 0 ? 0 : 1;
        // It leans, and the lean goes round with it.
        return tilt({ at: [r * Math.cos(a), y, r * Math.sin(a)], normal, color }, 0.3, turn);
      });
    });
  },
};

const ring: Solid = {
  tones: [[PAL.white, PAL.cyan, PAL.steel], [PAL.yellow, PAL.ember, PAL.darkRed]],
  points(turn) {
    return steps(90).flatMap((u) =>
      steps(24).map((v): Point => {
        const a = u * TAU;
        const b = v * TAU;
        const out: Vector = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
        const at: Vector = [5 * Math.cos(a) + 2.2 * out[0], 5 * Math.sin(a) + 2.2 * out[1], 2.2 * out[2]];
        // The colours wind around the tube, which makes it look twisted.
        const color = Math.floor((3 * u + v) * 2) % 2 === 0 ? 0 : 1;
        return turnY(turnX({ at, normal: out, color }, 0.5), turn * TAU);
      }),
    );
  },
};

const beads: Solid = {
  tones: [[PAL.white, PAL.yellow, PAL.ember], [PAL.silver, '#3cd850', '#0c7410']],
  points(turn) {
    const corners: Vector[] = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
    return corners.flatMap(([cx, cy, cz], i) =>
      sphere().map((n) => {
        const at: Vector = [cx * 2.5 + n[0] * 3.1, cy * 2.5 + n[1] * 3.1, cz * 2.5 + n[2] * 3.1];
        return turnY(turnX({ at, normal: n, color: i < 2 ? 0 : 1 }, 0.4), turn * TAU);
      }),
    );
  },
};

const star: Solid = {
  tones: [['#ffb0ff', '#f048e0', '#8c1884'], [PAL.white, PAL.silver, PAL.grey]],
  points(turn) {
    const axes: Vector[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    // The spikes fold in and out, those across against those up and down.
    const fold = Math.cos(turn * TAU);
    return axes.flatMap(([ax, ay, az], i) => {
      const length = 6 + (i < 2 ? 1.8 : -1.8) * fold;
      return steps(24).flatMap((v) =>
        steps(20).map((u): Point => {
          const a = u * TAU;
          const r = 2.8 * (1 - v);
          // Two directions across the spike.
          const p: Vector = [ay + az, ax, 0];
          const q: Vector = [0, az, ax + ay];
          const across = (k: 0 | 1 | 2) => p[k] * Math.cos(a) + q[k] * Math.sin(a);
          const axis: Vector = [ax, ay, az];
          const along = (k: 0 | 1 | 2) => axis[k] * v * length + across(k) * r;
          const normal: Vector = [across(0) + ax * 0.4, across(1) + ay * 0.4, across(2) + az * 0.4];
          const point: Point = { at: [along(0), along(1), along(2)], normal, color: i < 2 ? 0 : 1 };
          return turnX(turnY(point, (turn * TAU) / 2 + 0.4), 0.45);
        }),
      );
    });
  },
};

const SOLIDS: Record<EnemyKind, Solid> = { top, ring, beads, star };

const frames = new Map(
  ENEMY_KINDS.map((kind) => [kind, Array.from({ length: SPIN_FRAMES }, (_, i) => render(SOLIDS[kind], i / SPIN_FRAMES))]),
);

export function enemySprite(kind: EnemyKind, frame: number): Sprite {
  return frames.get(kind)![frame % SPIN_FRAMES];
}

function render(solid: Solid, turn: number): Sprite {
  const depth = new Float32Array(SIZE * SIZE).fill(-Infinity);
  const pixels = new Array<string>(SIZE * SIZE).fill('.');
  for (const { at, normal, color } of solid.points(turn)) {
    const x = Math.floor(at[0] + SIZE / 2);
    const y = Math.floor(at[1] + SIZE / 2);
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || at[2] <= depth[y * SIZE + x]) continue;
    depth[y * SIZE + x] = at[2];
    const lit = (normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2]) / Math.hypot(...normal);
    const tone = lit > 0.7 ? 0 : lit > 0.15 ? 1 : 2;
    pixels[y * SIZE + x] = String(color * 3 + tone + 1);
  }
  const rows = Array.from({ length: SIZE }, (_, y) => pixels.slice(y * SIZE, (y + 1) * SIZE).join(''));
  return buildSprite({ rows, colors: solid.tones.flat() });
}

function sphere(): Vector[] {
  return steps(18).flatMap((v) => {
    const b = (v + 1 / 36) * Math.PI;
    return steps(28).map((u): Vector => {
      const a = u * TAU;
      return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
    });
  });
}

function turnX({ at, normal, color }: Point, angle: number): Point {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const f = ([x, y, z]: Vector): Vector => [x, y * c - z * s, y * s + z * c];
  return { at: f(at), normal: f(normal), color };
}

function turnY({ at, normal, color }: Point, angle: number): Point {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const f = ([x, y, z]: Vector): Vector => [x * c + z * s, y, z * c - x * s];
  return { at: f(at), normal: f(normal), color };
}

/** Lean by `angle` towards the side that `turn` has come to. */
function tilt(point: Point, angle: number, turn: number): Point {
  return turnY(turnX(turnY(point, -turn * TAU), angle), turn * TAU);
}
