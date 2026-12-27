/** The paintwork: everything on a cabinet is drawn from its game's title, score and two colours. */
import { SHEET, type Rect } from './cabinet.ts';
import { rgb } from './maths.ts';

export interface Paintwork {
  readonly title: string;
  readonly colours: readonly [string, string];
  /** What the scoreboard above the coin door says. */
  readonly scoreboard: string;
}

type Ctx = CanvasRenderingContext2D;
type Pattern = (ctx: Ctx, w: number, h: number, dark: string, bright: string) => void;

const INK = '#08081a';
const tileFont = (size: number) => `${size}px "Encore Tile", monospace`;

/** Lit parts of the front, in its own coordinates: the PLAY plate and the coin slots. */
const LIT: readonly Rect[] = [[106, 80, 300, 130], [196, 300, 16, 40], [300, 300, 16, 40]];

/** Paint a sheet. `index` picks the pattern, so that neighbours differ. */
export function paint(ctx: Ctx, work: Paintwork, index: number): void {
  const [c1, c2] = work.colours;
  ctx.clearRect(0, 0, SHEET.width, SHEET.height);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'miter';

  const pattern = PATTERNS[index % PATTERNS.length];
  const art = (w: number, h: number) => {
    ctx.fillStyle = shade(c1, 0.82);
    ctx.fillRect(0, 0, w, h);
    pattern(ctx, w, h, shade(c1, 0.82), c2);
    ctx.globalAlpha = 1;
  };

  within(ctx, SHEET.marquee, (w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, shade(c1, 1.25));
    gradient.addColorStop(1, shade(c1, 0.7));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = c2;
    for (let i = 0; i < 4; i++) {
      const wide = 13 - i * 3;
      ctx.globalAlpha = 0.95 - i * 0.2;
      for (const x of [28 + i * 44, w - 28 - i * 44]) {
        polygon(ctx, [x - wide + 40, 0], [x + wide + 40, 0], [x + wide - 40, h], [x - wide - 40, h]);
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 14, w, 14);
    fit(ctx, work.title, w - 130, 128);
    const y = h / 2 + 6;
    ctx.fillStyle = INK;
    for (const d of [4, 8, 12, 16]) ctx.fillText(work.title, w / 2 + d, y + d);
    outlined(ctx, work.title, w / 2, y, 16);
  });

  within(ctx, SHEET.scoreboard, (w, h) => {
    ctx.fillStyle = '#0a0204';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff4a30';
    fit(ctx, work.scoreboard, w - 60, 72);
    ctx.fillText(work.scoreboard, w / 2, h / 2 + 4);
    ctx.fillStyle = 'rgb(0 0 0 / 35%)';
    for (let y = 0; y < h; y += 9) ctx.fillRect(0, y, w, 2);
  });

  within(ctx, SHEET.side, (w, h) => {
    art(w, h);
    ctx.translate(w * 0.34, h * 0.5);
    ctx.rotate(-Math.PI / 2);
    fit(ctx, work.title, h * 0.74, 128);
    outlined(ctx, work.title, 0, 0, 22, 8);
  });

  within(ctx, SHEET.front, (w, h) => {
    art(w, h);
    ctx.fillStyle = 'rgb(6 6 20 / 35%)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0a0a1c';
    ctx.fillRect(96, 70, 320, 150);
    ctx.fillRect(136, 262, 240, 176);
    ctx.fillStyle = '#23263f';
    ctx.fillRect(144, 270, 224, 160);
    ctx.fillStyle = '#05050f';
    for (const x of [172, 276]) ctx.fillRect(x, 290, 64, 84);
    LIT.forEach((rect, i) => {
      ctx.fillStyle = i === 0 ? '#ffdc28' : '#ff3a20';
      ctx.fillRect(...rect);
    });
    ctx.fillStyle = '#0a0a1c';
    ctx.font = tileFont(64);
    ctx.fillText('PLAY', 256, 150);
  });
  markLit(ctx);
}

/** The neon sign, drawn as light on black. */
export function paintSign(ctx: Ctx): void {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = tileFont(144);
  const at = ['ENCORE', w / 2, h / 2 + 6] as const;
  ctx.shadowColor = '#ff2a4a';
  ctx.fillStyle = '#ff3050';
  for (const blur of [60, 24]) {
    ctx.shadowBlur = blur;
    ctx.fillText(...at);
  }
  ctx.shadowBlur = 0;
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ff4a5c';
  ctx.strokeText(...at);
  ctx.fillStyle = '#fff4e4';
  ctx.fillText(...at);
}

const PATTERNS: readonly Pattern[] = [
  function stripes(ctx, w, h, _, bright) {
    ctx.fillStyle = bright;
    for (const [x, wide, alpha] of [[-60, 120, 1], [80, 46, 0.8], [146, 22, 0.6]]) {
      ctx.globalAlpha = alpha;
      polygon(ctx, [x, h], [x + wide, h], [x + 60 + w * 0.55 + wide, 0], [x + 60 + w * 0.55, 0]);
    }
  },
  function sun(ctx, w, h, dark, bright) {
    const [x, y] = [w * 0.5, h * 0.42];
    const ray = (i: number): [number, number] => {
      const a = (i / 8) * Math.PI;
      return [x + Math.cos(a) * h, y + Math.sin(a) * h];
    };
    ctx.fillStyle = bright;
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 16; i += 2) polygon(ctx, [x, y], ray(i), ray(i + 1));
    ctx.globalAlpha = 1;
    for (const [colour, radius] of [[dark, 0.3], [bright, 0.24]] as const) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x, y, w * radius, 0, 2 * Math.PI);
      ctx.fill();
    }
  },
  function chevrons(ctx, w, h, _, bright) {
    ctx.fillStyle = bright;
    const drop = w * 0.4;
    const thick = h * 0.055;
    for (let i = 0; i < 6; i++) {
      const y = h * (0.12 + i * 0.15);
      ctx.globalAlpha = 1 - i * 0.14;
      polygon(
        ctx,
        [0, y], [w / 2, y + drop], [w, y],
        [w, y + thick], [w / 2, y + drop + thick], [0, y + thick],
      );
    }
  },
  function rings(ctx, _w, h, _dark, bright) {
    ctx.strokeStyle = bright;
    for (let i = 0; i < 6; i++) {
      ctx.globalAlpha = 1 - i * 0.13;
      ctx.lineWidth = 34 - i * 4;
      ctx.beginPath();
      ctx.arc(0, h, h * (0.22 + i * 0.14), -Math.PI / 2, 0);
      ctx.stroke();
    }
  },
];

/** Lit pixels get half the alpha; the shader reads that as "glows". */
function markLit(ctx: Ctx): void {
  const [left, top] = SHEET.front;
  for (const [x, y, w, h] of LIT) {
    const image = ctx.getImageData(left + x, top + y, w, h);
    for (let i = 3; i < image.data.length; i += 4) image.data[i] = 128;
    ctx.putImageData(image, left + x, top + y);
  }
}

function within(ctx: Ctx, [x, y, w, h]: Rect, draw: (w: number, h: number) => void): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  draw(w, h);
  ctx.restore();
}

function polygon(ctx: Ctx, ...points: readonly (readonly [number, number])[]): void {
  ctx.beginPath();
  for (const point of points) ctx.lineTo(...point);
  ctx.fill();
}

/** Set the largest font, in whole steps of the 8-pixel letters, that fits. */
function fit(ctx: Ctx, text: string, width: number, largest: number): void {
  let size = largest;
  ctx.font = tileFont(size);
  while (size > 16 && ctx.measureText(text).width > width) {
    size -= 8;
    ctx.font = tileFont(size);
  }
}

function outlined(ctx: Ctx, text: string, x: number, y: number, thick: number, shift = 0): void {
  ctx.lineWidth = thick;
  ctx.strokeStyle = INK;
  ctx.strokeText(text, x + shift, y + shift);
  ctx.fillStyle = '#fff';
  ctx.fillText(text, x, y);
}

function shade(hex: string, by: number): string {
  return `rgb(${rgb(hex).map((v) => Math.round(Math.min(1, v * by) * 255)).join(' ')})`;
}
