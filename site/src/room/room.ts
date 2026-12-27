/** The 3D arcade: cabinets on a turntable, their lights, and the camera. */
import type { Clip } from '@encore/shared/listing';
import { buildCabinet, HALF_WIDTH, HEIGHT, SHEET } from './cabinet.ts';
import { Gl, type Mesh, type Target } from './gl.ts';
import {
  approach, clamp, lookAt, mix, mix3, multiply, neon, perspective, project, rgb, smooth, smoother, type Mat4, type Vec3,
} from './maths.ts';
import { paint, paintSign, type Paintwork } from './paint.ts';
import * as shaders from './shaders.ts';
import { Turntable } from './turntable.ts';

export interface RoomGame extends Paintwork {
  readonly id: string;
  readonly picture: string;
  readonly clip: Clip | null;
}

/** Where a cabinet is on the page, in CSS pixels. */
export interface Place {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** Higher is nearer. */
  readonly rank: number;
  /** False round the back, where it can't be clicked. */
  readonly front: boolean;
}

export interface RoomEvents {
  /** Called for every game on every frame. */
  onPlace(index: number, place: Place): void;
  /** The browser took the graphics away; the room has stopped. */
  onLost(): void;
}

interface Picture {
  readonly url: string;
  readonly texture: WebGLTexture;
  readonly width: number;
  readonly height: number;
}

interface Cabinet {
  readonly sheet: WebGLTexture;
  /** What `sheet` was painted from. */
  painted: string;
  picture: Picture | null;
  clip: (Picture & Clip) | null;
  /** From 0 (dark) to 1 (lit). */
  power: number;
}

interface Targets {
  readonly size: string;
  readonly smooth: WebGLFramebuffer;
  readonly scene: Target;
  readonly mirror: Target;
  readonly glow: readonly [Target, Target];
  readonly haze: readonly [Target, Target];
}

const FOV = (32 * Math.PI) / 180;
/** The lamp flickers on, one step every 0.07 s. */
const FLICKER = [0, 1, 0.15, 0.9, 0.1, 0.3, 1, 0.55, 0.9, 0.75];
const FLICKER_STEP = 0.07;
/** Power of a cabinet that isn't chosen, and of one under the pointer. */
const IDLE = 0.2;
const HOVER = 0.5;
/** Milliseconds: the flight into a screen, and when the picture comes back if the page is still here. */
const DIVE = 1150;
const DIVE_BACK = 1900;
const DIVE_END = 2300;
/** Device pixels drawn at most, and how far a slow device may lower that. */
const MAX_PIXELS = 2.6e6;
const MIN_SCALE = 0.5;
const LAMP_TINT: Vec3 = [0.62, 0.74, 1];

export class Room {
  /** The game under the pointer, or -1. */
  hover = -1;

  private readonly canvas: HTMLCanvasElement;
  private readonly events: RoomEvents;
  private readonly gl: Gl;
  private readonly programs;
  private readonly meshes: { cabinet: Mesh; plane: Mesh; beam: Mesh; dust: Mesh };
  private readonly blank: WebGLTexture;
  private sign: WebGLTexture;
  private readonly brush: CanvasRenderingContext2D;
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly started = performance.now();
  private readonly cabinets = new Map<string, Cabinet>();
  private games: readonly RoomGame[] = [];
  private table = new Turntable(0);
  private targets: Targets | null = null;
  private fontReady = false;
  private stopped = false;

  private selected = 0;
  private selectedAt = this.started;
  /** The turntable's position, in games. */
  private view = 0;
  private speed = 0;
  private dragging = false;
  private pointer: [number, number] = [0, 0];
  private lean: [number, number] = [0, 0];
  private light1: Vec3 = [1, 1, 1];
  private light2: Vec3 = [1, 1, 1];
  private dive: { at: number; done: (() => void) | null } | null = null;

  private last = this.started;
  private scale = 1;
  private slowFrames = 0;

  /** Throws if the browser can't show it. */
  constructor(canvas: HTMLCanvasElement, events: RoomEvents) {
    this.canvas = canvas;
    this.events = events;
    const gl = (this.gl = new Gl(canvas));
    this.programs = {
      cabinet: gl.program(shaders.CABINET_VERT, shaders.CABINET_FRAG),
      wall: gl.program(shaders.PLANE_VERT, shaders.WALL_FRAG),
      floor: gl.program(shaders.PLANE_VERT, shaders.FLOOR_FRAG),
      sign: gl.program(shaders.PLANE_VERT, shaders.SIGN_FRAG),
      beam: gl.program(shaders.BEAM_VERT, shaders.BEAM_FRAG),
      dust: gl.program(shaders.DUST_VERT, shaders.DUST_FRAG),
      bright: gl.program(shaders.SCREEN_VERT, shaders.BRIGHT_FRAG),
      blur: gl.program(shaders.SCREEN_VERT, shaders.BLUR_FRAG),
      final: gl.program(shaders.SCREEN_VERT, shaders.FINAL_FRAG),
    };
    this.meshes = {
      cabinet: gl.mesh(buildCabinet(), [3, 3, 3]),
      plane: gl.mesh(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), [3]),
      beam: gl.mesh(buildBeam(), [3]),
      dust: gl.mesh(Float32Array.from({ length: 270 }, () => Math.random()), [3]),
    };
    this.blank = gl.plain(10, 10, 20, 255);
    this.sign = gl.plain(0, 0, 0, 0);
    this.brush = canvas2d(SHEET.width, SHEET.height);

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.stopped = true;
      events.onLost();
    });
    const ready = () => this.onFont();
    document.fonts.load('32px "Encore Tile"', 'ENCORE').then(ready, ready);
    requestAnimationFrame(this.frame);
  }

  setGames(games: readonly RoomGame[]): void {
    this.games = games;
    if (games.length !== this.table.count) this.table = new Turntable(games.length);
    const ids = new Set(games.map((game) => game.id));
    for (const [id, cabinet] of this.cabinets) {
      if (ids.has(id)) continue;
      for (const texture of [cabinet.sheet, cabinet.picture?.texture, cabinet.clip?.texture]) {
        if (texture) this.gl.ctx.deleteTexture(texture);
      }
      this.cabinets.delete(id);
    }
    games.forEach((game, i) => this.prepare(game, i));
  }

  /** `now` puts the game at the front without turning there. */
  select(index: number, now = false): void {
    if (index !== this.selected || now) this.selectedAt = performance.now();
    this.selected = index;
    if (!now) return;
    this.view = this.goal;
    [this.light1, this.light2] = this.lights;
  }

  /** The pointer's place in the room, from -1 to 1. The camera leans that way. */
  point(x: number, y: number): void {
    this.pointer = [x, y];
  }

  drag(pixels: number): void {
    const width = this.canvas.clientWidth;
    const moved = -pixels / (width * (width < 760 ? 0.62 : 0.26));
    this.dragging = true;
    this.speed = moved;
    this.view += moved;
    if (!this.table.wraps) this.view = clamp(this.view, -0.35, this.table.count - 0.65);
  }

  /** Let go. Returns the game that the turntable comes to rest at. */
  release(): number {
    this.dragging = false;
    return this.table.at(this.view + clamp(this.speed * 6, -1, 1));
  }

  /** Fly into the chosen screen, then call `done`. */
  enter(done: () => void): void {
    if (this.motion.matches) done();
    else this.dive = { at: performance.now(), done };
  }

  /** Back in front of the cabinets, for when the browser shows the page again. */
  reset(): void {
    this.dive = null;
    this.selectedAt = performance.now();
  }

  private get goal(): number {
    const { count, wraps } = this.table;
    // A few games fit on the page together, so meet them half way.
    const few = !wraps && count <= 3 && this.canvas.clientWidth > this.canvas.clientHeight;
    return few ? mix(this.selected, (count - 1) / 2, 0.42) : this.selected;
  }

  /** The chosen game's colours, which light the room. */
  private get lights(): [Vec3, Vec3] {
    const [a, b] = this.games[this.selected].colours;
    return [neon(rgb(a)), neon(rgb(b))];
  }

  private onFont(): void {
    if (this.stopped) return;
    this.fontReady = true;
    const ctx = canvas2d(1024, 256);
    paintSign(ctx);
    this.sign = this.gl.texture(ctx.canvas);
    this.games.forEach((game, i) => this.prepare(game, i));
  }

  /** Paint and load what has changed. */
  private prepare(game: RoomGame, index: number): void {
    let cabinet = this.cabinets.get(game.id);
    if (!cabinet) {
      cabinet = { sheet: this.gl.texture(undefined, true), painted: '', picture: null, clip: null, power: 0 };
      this.cabinets.set(game.id, cabinet);
    }
    const { picture, clip } = game;
    const current = cabinet;
    if (current.picture?.url !== picture) this.load(game.id, picture, (loaded) => (current.picture = loaded));
    if (!clip) current.clip = null;
    else if (current.clip?.url !== clip.sheet) {
      this.load(game.id, clip.sheet, (loaded) => (current.clip = { ...clip, ...loaded }));
    }

    const paintwork = [game.title, game.scoreboard, ...game.colours, index].join('|');
    if (!this.fontReady || current.painted === paintwork) return;
    current.painted = paintwork;
    paint(this.brush, game, index);
    const gl = this.gl.ctx;
    gl.bindTexture(gl.TEXTURE_2D, current.sheet);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.brush.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  /** A picture that can't be loaded leaves the screen as it was. */
  private load(id: string, url: string, done: (picture: Picture) => void): void {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      if (this.stopped || !this.cabinets.has(id)) return;
      done({ url, texture: this.gl.texture(image), width: image.naturalWidth, height: image.naturalHeight });
    };
    image.src = url;
  }

  private readonly frame = (now: number): void => {
    if (this.stopped) return;
    requestAnimationFrame(this.frame);
    if (this.games.length && this.canvas.clientWidth) this.render(now);
  };

  private render(now: number): void {
    const calm = this.motion.matches;
    const elapsed = now - this.last;
    const dt = Math.min(0.05, Math.max(0, elapsed / 1000));
    this.last = now;
    this.adapt(elapsed);
    const targets = this.resize();
    const { width: W, height: H } = targets.scene;
    const aspect = W / H;
    const tall = aspect < 1;
    const time = calm ? 8 : (now - this.started) / 1000;

    // The turntable. A phone's cabinets stand closer, so that the neighbours can be seen.
    const { table } = this;
    const radius = table.radius(tall ? 0.68 : 0.92);
    const hub: Vec3 = [0, 0, -radius];
    if (!this.dragging) this.view += table.offset(this.goal, this.view) * (calm ? 1 : approach(7, dt));
    const angle = (i: number) => table.offset(i, this.view) * table.step;
    const standing = (a: number): Vec3 => [Math.sin(a) * radius, 0, hub[2] + Math.cos(a) * radius];
    const front = angle(this.selected);
    const spot = standing(front);

    // The lights.
    const since = calm ? 9 : (now - this.selectedAt) / 1000;
    const opening = calm ? 1 : clamp((time - 0.25) / 0.5, 0, 1);
    const flicker = FLICKER[Math.floor(Math.max(0, since) / FLICKER_STEP)] ?? 1;
    const lit = opening * (0.55 + 0.45 * flicker);
    this.games.forEach((game, i) => {
      const cabinet = this.cabinets.get(game.id)!;
      const goal = i === this.selected ? 1 : i === this.hover ? HOVER : IDLE;
      cabinet.power = calm ? goal : mix(cabinet.power, goal, approach(i === this.selected ? 12 : 5, dt));
    });
    const [light1, light2] = this.lights;
    this.light1 = mix3(this.light1, light1, calm ? 1 : approach(5, dt));
    this.light2 = mix3(this.light2, light2, calm ? 1 : approach(5, dt));

    // The camera.
    const span = tall ? Math.max(3.55, 1.62 / aspect) : 3.45;
    const distance = span / 2 / Math.tan(FOV / 2) + 0.42;
    this.lean = this.lean.map((v, i) => (calm ? 0 : mix(v, this.pointer[i], approach(4, dt)))) as [number, number];
    let eye: Vec3 = [this.lean[0] * 0.55, 1.42 - this.lean[1] * 0.22, distance];
    let aim: Vec3 = [this.lean[0] * 0.05, tall ? 0.98 : 1, 0];
    let wash = 0;
    let lamp = lit;
    if (this.dive) {
      const past = now - this.dive.at;
      const t = clamp(past / DIVE, 0, 1);
      const e = smoother(t);
      const before = (y: number, z: number): Vec3 => [spot[0] + Math.sin(front) * z, y, spot[2] + Math.cos(front) * z];
      eye = mix3(eye, before(1.46, 0.62 / aspect + 0.34 > 0.9 ? 0.95 : 0.6), e);
      aim = mix3(aim, before(1.36, 0.17), Math.min(1, e * 1.6));
      wash = t < 1 ? t ** 5 : clamp(1 - (past - DIVE_BACK) / (DIVE_END - DIVE_BACK), 0, 1);
      lamp *= 1 - clamp(past / 500, 0, 1);
      if (t === 1) {
        this.dive.done?.();
        this.dive.done = null;
      }
      if (past > DIVE_END) this.dive = null;
    }
    const VP = multiply(perspective(FOV, aspect, 0.05, 60), lookAt(eye, aim));

    // The wall is behind the whole circle; what hangs on it is scaled to look as big wherever that is.
    const wallZ = table.wraps ? -2 * radius - 1.4 : -4.2;
    const far = (distance - wallZ) / distance;
    const signWidth = (tall ? aspect * 1.42 : 1) * far;
    const signY = 1.42 + ((tall ? 2.55 : 2.4) - 1.42) * far;

    const basics = {
      VP, eye, spot, lit, time, r1: this.light1, r2: this.light2, calm: calm ? 1 : 0,
    };
    const order = this.games
      .map((game, index) => ({ game, index, angle: angle(index) }))
      .sort((a, b) => Math.cos(b.angle) - Math.cos(a.angle));

    const { gl } = this;
    const ctx = gl.ctx;
    const drawRoom = (flip: 1 | -1) => {
      gl.use(this.programs.cabinet, { ...basics, flip, fog: table.wraps ? 0.34 : 0.16 });
      for (const { game, index, angle: a } of order) {
        const cabinet = this.cabinets.get(game.id)!;
        const chosen = index === this.selected;
        const [x, y, z] = standing(a);
        gl.set({
          M: [x, y, z, a],
          c1: rgb(game.colours[0]),
          c2: rgb(game.colours[1]),
          power: chosen ? cabinet.power * flicker : cabinet.power * opening,
          // The chosen screen opens from a line.
          opened: chosen && !calm ? smooth(clamp((since - 0.12) / 0.3, 0, 1)) : 1,
          A: cabinet.painted ? cabinet.sheet : this.blank,
          ...this.onScreen(cabinet, chosen && !calm ? since - 0.3 : null),
        });
        gl.draw(this.meshes.cabinet);
      }
      gl.use(this.programs.wall, {
        ...basics, flip, at: [0, 6, wallZ], size: [40, 12, -1], k: far,
        arch: tall ? [aspect * 1.36, aspect * 0.3] : [1.5, 0.42],
      });
      gl.draw(this.meshes.plane);
      this.addLight(() => {
        gl.use(this.programs.sign, {
          ...basics, flip, T: this.sign, at: [0, signY, wallZ + 0.1], size: [signWidth, signWidth / 4, -1],
        });
        gl.draw(this.meshes.plane);
      });
    };

    ctx.enable(ctx.DEPTH_TEST);
    ctx.clearColor(0.012, 0.013, 0.03, 0);
    this.begin(targets.mirror.frame, targets.mirror.width, targets.mirror.height);
    drawRoom(-1);
    ctx.bindTexture(ctx.TEXTURE_2D, targets.mirror.texture);
    ctx.generateMipmap(ctx.TEXTURE_2D);

    this.begin(targets.smooth, W, H);
    drawRoom(1);
    gl.use(this.programs.floor, {
      ...basics, flip: 1, R: targets.mirror.texture, res: [W, H], hub, rad: radius,
      ang: -this.view * table.step, turn: table.step, at: [0, 0, 0], size: [16, 0, 16],
    });
    gl.draw(this.meshes.plane);
    this.addLight(() => {
      const pixel = W / this.canvas.clientWidth;
      const light = { ...basics, lit: lamp, tint: LAMP_TINT };
      gl.use(this.programs.beam, { ...light, spotz: spot[2] + 0.2, cell: Math.max(1, Math.round(pixel * 2)) });
      gl.draw(this.meshes.beam);
      if (calm) return;
      gl.use(this.programs.dust, { ...light, px: pixel });
      gl.draw(this.meshes.dust, ctx.POINTS);
    });
    ctx.disable(ctx.DEPTH_TEST);
    gl.resolve(targets.smooth, targets.scene);
    ctx.bindTexture(ctx.TEXTURE_2D, targets.scene.texture);
    ctx.generateMipmap(ctx.TEXTURE_2D);
    this.finish(targets, { dive: wash, time, asp: aspect });

    for (const [rank, { index, angle: a }] of order.entries()) {
      this.events.onPlace(index, this.placeOnPage(VP, standing(a), a, order.length - rank));
    }
  }

  /** The picture on a cabinet's screen, or the clip's frame at `seconds`. */
  private onScreen({ picture, clip }: Cabinet, seconds: number | null) {
    if (clip && seconds !== null) {
      const rows = Math.ceil(clip.frames / clip.across);
      const i = Math.floor(Math.max(0, seconds) * clip.fps) % clip.frames;
      return {
        P: clip.texture,
        psize: [clip.width / clip.across, clip.height / rows],
        frame: [(i % clip.across) / clip.across, Math.floor(i / clip.across) / rows, 1 / clip.across, 1 / rows],
      };
    }
    return {
      P: picture?.texture ?? this.blank,
      psize: picture ? [picture.width, picture.height] : [224, 256],
      frame: [0, 0, 1, 1],
    };
  }

  /** Glow, then everything together onto the page. */
  private finish(targets: Targets, final: Record<string, number>): void {
    const { gl, programs } = this;
    const pass = (to: Target, program: keyof typeof programs, from: Target, d: [number, number] = [0, 0]) => {
      this.into(to.frame, to.width, to.height);
      gl.use(programs[program], { T: from.texture, d });
      gl.draw(this.meshes.plane);
    };
    const blur = ([a, b]: readonly [Target, Target], reach: number) => {
      pass(b, 'blur', a, [reach / a.width, 0]);
      pass(a, 'blur', b, [0, reach / a.height]);
    };
    pass(targets.glow[0], 'bright', targets.scene);
    for (const reach of [1, 2]) blur(targets.glow, reach);
    pass(targets.haze[0], 'blur', targets.glow[0], [1 / targets.haze[0].width, 0]);
    for (const reach of [1, 2, 3]) blur(targets.haze, reach);
    this.into(null, targets.scene.width, targets.scene.height);
    gl.use(programs.final, {
      ...final, T: targets.scene.texture, B1: targets.glow[0].texture, B2: targets.haze[0].texture,
    });
    gl.draw(this.meshes.plane);
  }

  private into(frame: WebGLFramebuffer | null, width: number, height: number): void {
    this.gl.ctx.bindFramebuffer(this.gl.ctx.FRAMEBUFFER, frame);
    this.gl.ctx.viewport(0, 0, width, height);
  }

  private begin(frame: WebGLFramebuffer, width: number, height: number): void {
    this.into(frame, width, height);
    this.gl.ctx.clear(this.gl.ctx.COLOR_BUFFER_BIT | this.gl.ctx.DEPTH_BUFFER_BIT);
  }

  /** Draw something that only adds light. */
  private addLight(draw: () => void): void {
    const { ctx } = this.gl;
    ctx.enable(ctx.BLEND);
    ctx.blendFunc(ctx.ONE, ctx.ONE);
    ctx.depthMask(false);
    draw();
    ctx.depthMask(true);
    ctx.disable(ctx.BLEND);
  }

  private placeOnPage(VP: Mat4, [px, , pz]: Vec3, a: number, rank: number): Place {
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    const xs: number[] = [];
    const ys: number[] = [];
    for (const x of [-HALF_WIDTH, HALF_WIDTH]) {
      for (const y of [0, HEIGHT]) {
        for (const z of [-0.4, 0.5]) {
          const [u, v] = project(VP, [px + cos * x + sin * z, y, pz - sin * x + cos * z]);
          xs.push(u);
          ys.push(v);
        }
      }
    }
    const { clientWidth, clientHeight } = this.canvas;
    const left = Math.min(...xs);
    const top = Math.max(...ys);
    return {
      x: ((left + 1) / 2) * clientWidth,
      y: ((1 - top) / 2) * clientHeight,
      width: ((Math.max(...xs) - left) / 2) * clientWidth,
      height: ((top - Math.min(...ys)) / 2) * clientHeight,
      rank,
      front: cos > 0.3,
    };
  }

  /** Lower the sharpness if frames keep taking too long. A long gap is a hidden tab, not a slow device. */
  private adapt(elapsed: number): void {
    if (elapsed <= 34 || elapsed > 400) {
      this.slowFrames = Math.max(0, this.slowFrames - 1);
    } else if (++this.slowFrames > 45 && this.scale > MIN_SCALE) {
      this.scale = Math.max(MIN_SCALE, this.scale * 0.75);
      this.slowFrames = 0;
    }
  }

  private resize(): Targets {
    const { canvas, gl } = this;
    const { clientWidth, clientHeight } = canvas;
    const density = Math.min(
      Math.min(window.devicePixelRatio || 1, 2) * this.scale,
      Math.sqrt(MAX_PIXELS / (clientWidth * clientHeight)),
    );
    const W = Math.max(2, Math.round(clientWidth * density));
    const H = Math.max(2, Math.round(clientHeight * density));
    const size = `${W}x${H}`;
    if (this.targets?.size === size) return this.targets;

    if (this.targets) {
      const { smooth: edges, scene, mirror, glow, haze } = this.targets;
      gl.drop(edges);
      for (const target of [scene, mirror, ...glow, ...haze]) gl.drop(target.frame);
    }
    canvas.width = W;
    canvas.height = H;
    const part = (n: number) => gl.target(Math.max(1, Math.floor(W / n)), Math.max(1, Math.floor(H / n)));
    this.targets = {
      size,
      smooth: gl.smoothFrame(W, H),
      scene: gl.target(W, H, { mipmaps: true }),
      mirror: gl.target(Math.ceil(W / 2), Math.ceil(H / 2), { depth: true, mipmaps: true }),
      glow: [part(4), part(4)],
      haze: [part(16), part(16)],
    };
    return this.targets;
  }
}

/** A cone's side: x and z on a circle, y from 0 at the floor to 1 at the lamp. */
function buildBeam(): Float32Array<ArrayBuffer> {
  const SIDES = 40;
  const out: number[] = [];
  const at = (i: number, y: number) => {
    const a = (i / SIDES) * 2 * Math.PI;
    out.push(Math.cos(a), y, Math.sin(a));
  };
  for (let i = 0; i < SIDES; i++) {
    for (const [side, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) at(i + side, y);
  }
  return new Float32Array(out);
}

function canvas2d(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d', { willReadFrequently: true })!;
}
