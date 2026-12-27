import { SCREEN_H, SCREEN_W } from './config.ts';

/**
 * Owns the low-res offscreen framebuffer and blits it to the visible canvas at
 * the largest integer scale (in device pixels) that fits the window.
 */
export class Display {
  /** Draw everything here, in logical 224x256 pixels. */
  readonly ctx: CanvasRenderingContext2D;
  private readonly screen: HTMLCanvasElement;
  private readonly buffer: HTMLCanvasElement;
  private readonly screenCtx: CanvasRenderingContext2D;

  constructor(screen: HTMLCanvasElement) {
    this.screen = screen;
    this.buffer = document.createElement('canvas');
    this.buffer.width = SCREEN_W;
    this.buffer.height = SCREEN_H;
    this.ctx = get2d(this.buffer);
    this.screenCtx = get2d(screen);

    this.resize();
    // Also fires when the window moves to a monitor with another pixel ratio, if its size changes.
    window.addEventListener('resize', () => this.resize());
  }

  present(): void {
    const { screenCtx, screen } = this;
    screenCtx.imageSmoothingEnabled = false;
    screenCtx.drawImage(this.buffer, 0, 0, screen.width, screen.height);
  }

  /** Logical x of a position in the window. */
  toLogicalX(clientX: number): number {
    const box = this.screen.getBoundingClientRect();
    return ((clientX - box.left) / box.width) * SCREEN_W;
  }

  private resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const fit = Math.min((innerWidth * dpr) / SCREEN_W, (innerHeight * dpr) / SCREEN_H);
    const scale = Math.max(1, Math.floor(fit));
    this.screen.width = SCREEN_W * scale;
    this.screen.height = SCREEN_H * scale;
    // CSS size maps each canvas pixel to exactly one device pixel.
    this.screen.style.width = `${this.screen.width / dpr}px`;
    this.screen.style.height = `${this.screen.height / dpr}px`;
  }
}

function get2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas 2D not supported');
  ctx.imageSmoothingEnabled = false;
  return ctx;
}
