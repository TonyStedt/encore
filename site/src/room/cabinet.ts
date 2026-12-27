/** The shape of a cabinet, built once and shared by every game. */
import { cross, mix, normalize, sub, type Vec3 } from './maths.ts';

/** Which part of the cabinet a triangle belongs to: `m` in CABINET_FRAG. */
export const Part = {
  body: 0,
  side: 1,
  marquee: 2,
  screen: 3,
  trim: 4,
  panel: 5,
  stick: 6,
  button: 7,
  scoreboard: 8,
  front: 9,
  metal: 10,
} as const;

/** A rectangle: left, top, width, height. */
export type Rect = readonly [number, number, number, number];

/** Where each painted surface is on a game's sheet (see paint.ts). */
export const SHEET = {
  width: 1024,
  height: 1536,
  marquee: [0, 0, 1024, 320],
  scoreboard: [0, 320, 1024, 160],
  front: [0, 480, 512, 480],
  side: [512, 480, 512, 1004],
} as const satisfies Record<string, number | Rect>;

export const HALF_WIDTH = 0.46;
export const HEIGHT = 2.075;
/** Numbers per corner: position, normal, texture position and part. */
export const FLOATS = 9;

const INSIDE = 0.42;
const DEPTH = 1.05;
const BACK = -0.46;

type Point = readonly [z: number, y: number];
type Uv = readonly [number, number];

/** Outline of a side panel, counter-clockwise from the bottom of the back. */
export const OUTLINE: readonly Point[] = [
  [BACK, 0], [0.4, 0], [0.4, 0.76], [0.59, 0.815], [0.59, 0.975], [0.37, 1.06],
  [0.27, 1.22], [0.27, 1.52], [0.45, 1.72], [0.45, 2.02], [0.35, HEIGHT], [BACK, HEIGHT],
];

export function buildCabinet(): Float32Array<ArrayBuffer> {
  const out: number[] = [];

  const triangle = (corners: readonly Vec3[], normal: Vec3, uvs: readonly Uv[], part: number) => {
    corners.forEach((p, i) => out.push(...p, ...normal, ...uvs[i], part));
  };

  /** Corners as seen from outside: bottom left, bottom right, top right, top left. */
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, part: number, rect?: Rect) => {
    const normal = normalize(cross(sub(b, a), sub(d, a)));
    // Without a place on the sheet, texture positions run from 0 to 1 upwards.
    const [u0, v0, u1, v1] = rect
      ? [
          rect[0] / SHEET.width,
          rect[1] / SHEET.height,
          (rect[0] + rect[2]) / SHEET.width,
          (rect[1] + rect[3]) / SHEET.height,
        ]
      : [0, 1, 1, 0];
    triangle([a, b, c], normal, [[u0, v1], [u1, v1], [u1, v0]], part);
    triangle([a, c, d], normal, [[u0, v1], [u1, v0], [u0, v0]], part);
  };

  /** A panel between the two sides, from one point of the profile to the next. */
  const strip = (p: Point, q: Point, part: number, rect?: Rect) =>
    quad([-INSIDE, p[1], p[0]], [INSIDE, p[1], p[0]], [INSIDE, q[1], q[0]], [-INSIDE, q[1], q[0]], part, rect);

  strip([0.37, 0.05], [0.37, 0.78], Part.front, SHEET.front);
  strip([0.37, 0.78], [0.555, 0.82], Part.body);
  strip([0.555, 0.82], [0.555, 0.95], Part.scoreboard, SHEET.scoreboard);
  strip([0.555, 0.95], [0.25, 1.04], Part.panel);
  strip([0.25, 1.04], [0.09, 1.68], Part.screen);
  strip([0.09, 1.68], [0.41, 1.735], Part.body);
  strip([0.41, 1.735], [0.42, 2.0], Part.marquee, SHEET.marquee);
  strip([0.42, 2.0], [0.33, 2.05], Part.body);
  strip([0.33, 2.05], [-0.45, 2.05], Part.body);
  strip([-0.45, 2.05], [-0.45, 0], Part.body);

  const faces = triangulate(OUTLINE);
  for (const x of [-1, 1]) {
    const [left, top, width, height] = SHEET.side;
    const uv = ([z, y]: Point): Uv => {
      const along = (z - BACK) / DEPTH;
      // Mirrored on the right, so that the title reads the right way on both.
      return [
        (left + (x > 0 ? 1 - along : along) * width) / SHEET.width,
        (top + (1 - y / HEIGHT) * height) / SHEET.height,
      ];
    };
    for (const face of faces) {
      const points = face.map((i) => OUTLINE[i]);
      const at = (offset: number) => points.map(([z, y]): Vec3 => [x * offset, y, z]);
      triangle(at(HALF_WIDTH), [x, 0, 0], points.map(uv), Part.side);
      triangle(at(INSIDE), [-x, 0, 0], points.map(uv), Part.body);
    }
    const [lo, hi] = x < 0 ? [-HALF_WIDTH, -INSIDE] : [INSIDE, HALF_WIDTH];
    OUTLINE.forEach((a, i) => {
      const b = OUTLINE[(i + 1) % OUTLINE.length];
      quad([lo, a[1], a[0]], [hi, a[1], a[0]], [hi, b[1], b[0]], [lo, b[1], b[0]], Part.trim);
    });
  }

  // The stick and buttons stand on the sloping control panel.
  const up = normalize([0, 0.305, 0.09]);
  const back = normalize([0, 0.09, -0.305]);
  /** A point on the panel: `k` goes from its front edge (0) to the screen (1). */
  const onPanel = (x: number, k: number): Vec3 => [x, mix(0.95, 1.04, k), mix(0.555, 0.25, k)];
  const above = (o: Vec3, x: number, y: number, z: number): Vec3 => [
    o[0] + x,
    o[1] + up[1] * y + back[1] * z,
    o[2] + up[2] * y + back[2] * z,
  ];
  const drum = (o: Vec3, radius: number, height: number, part: number) => {
    const SIDES = 14;
    const rim = (i: number, y: number) => {
      const a = (i / SIDES) * 2 * Math.PI;
      return above(o, Math.cos(a) * radius, y, Math.sin(a) * radius);
    };
    for (let i = 0; i < SIDES; i++) {
      quad(rim(i + 1, 0), rim(i, 0), rim(i, height), rim(i + 1, height), part);
      triangle([above(o, 0, height, 0), rim(i, height), rim(i + 1, height)], up, [[0, 0], [0, 0], [0, 0]], part);
    }
  };
  const ball = (centre: Vec3, radius: number, part: number) => {
    const point = (i: number, j: number): Vec3 => {
      const a = (i / 8) * Math.PI;
      const b = (j / 12) * 2 * Math.PI;
      return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
    };
    const corner = (n: Vec3) =>
      out.push(centre[0] + n[0] * radius, centre[1] + n[1] * radius, centre[2] + n[2] * radius, ...n, 0, 0, part);
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 12; j++) {
        const [a, b, c, d] = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
        [a, b, c, a, c, d].forEach(corner);
      }
    }
  };

  const stick = onPanel(-0.2, 0.48);
  drum(stick, 0.05, 0.012, Part.body);
  drum(stick, 0.011, 0.1, Part.metal);
  ball(above(stick, 0, 0.115, 0), 0.038, Part.stick);
  for (const [x, k] of [[0.1, 0.4], [0.21, 0.5], [0.32, 0.4]]) {
    drum(onPanel(x, k), 0.042, 0.01, Part.body);
    drum(onPanel(x, k), 0.031, 0.024, Part.button);
  }
  return new Float32Array(out);
}

/** Cut an outline into triangles by taking off one ear at a time. */
export function triangulate(outline: readonly Point[]): [number, number, number][] {
  const area = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const left = outline.map((_, i) => i);
  const faces: [number, number, number][] = [];
  while (left.length > 3) {
    const corners = (i: number): [number, number, number] => [
      left[(i + left.length - 1) % left.length],
      left[i],
      left[(i + 1) % left.length],
    ];
    const ear = left.findIndex((_, i) => {
      const face = corners(i);
      const [a, b, c] = face.map((k) => outline[k]);
      if (area(a, b, c) <= 1e-7) return false;
      return !left.some((k) => {
        const p = outline[k];
        return !face.includes(k) && area(a, b, p) >= 0 && area(b, c, p) >= 0 && area(c, a, p) >= 0;
      });
    });
    if (ear < 0) throw new Error('Not a simple counter-clockwise outline');
    faces.push(corners(ear));
    left.splice(ear, 1);
  }
  faces.push([left[0], left[1], left[2]]);
  return faces;
}
