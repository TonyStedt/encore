import { ExitButton } from '@encore/shared/exit';
import { FullscreenSwitch } from '@encore/shared/fullscreen';
import { startLoop } from '@encore/shared/loop';
import { AudioEngine } from './audio/audio.ts';
import { openHighScores } from './core/highscores.ts';
import { Input } from './core/input.ts';
import { Display } from './core/scaling.ts';
import { Game } from './game.ts';
import { DebugOverlay } from './ui/debug.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#screen');
if (!canvas) throw new Error('Missing #screen canvas');

const display = new Display(canvas);
const game = new Game(new Input(canvas, (x) => display.toLogicalX(x)), new AudioEngine(), openHighScores(import.meta.env.VITE_SCORES_URL));

// F1 opens the debug overlay, in dev builds only.
const debug = import.meta.env.DEV ? new DebugOverlay(game) : null;

// The arcade page. In a build it has to be given, because a game can also be published on its own.
const exit = new ExitButton(import.meta.env.VITE_MENU_URL ?? (import.meta.env.DEV ? 'http://localhost:5175/' : null));
const fullscreen = new FullscreenSwitch();

startLoop({
  update: () => {
    debug?.begin();
    game.update();
    debug?.end('updates');
  },
  render: () => {
    debug?.begin();
    game.render(display.ctx);
    debug?.render(display.ctx);
    display.present();
    debug?.end('renders');
    exit.show(game.canExit);
    fullscreen.show(game.canExit);
    document.body.style.cursor = game.showsCursor ? '' : 'none';
  },
});

// For the browser console.
if (import.meta.env.DEV) Object.assign(window, { game });
