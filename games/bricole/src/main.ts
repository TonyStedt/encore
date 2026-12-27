import { startLoop } from '@encore/shared/loop';
import { AudioEngine } from './audio/audio.ts';
import { Input } from './core/input.ts';
import { Display } from './core/scaling.ts';
import { CAPSULE_KINDS } from './entities/capsules.ts';
import { Game } from './game.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#screen');
if (!canvas) throw new Error('Missing #screen canvas');

const display = new Display(canvas);
const game = new Game(new Input(canvas, (x) => display.toLogicalX(x)), new AudioEngine());

startLoop({
  update: () => game.update(),
  render: () => {
    game.render(display.ctx);
    display.present();
    // The craft is the cursor, except while paused.
    document.body.style.cursor = game.paused ? '' : 'none';
  },
});

if (import.meta.env.DEV) {
  // Expose the game for inspection from the browser console.
  Object.assign(window, { game });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyB') game.nextBackground();
    if (e.code === 'KeyN') game.skipRound();
    const kind = CAPSULE_KINDS[Number(e.key) - 1];
    if (kind) game.dropCapsule(kind);
  });
}
