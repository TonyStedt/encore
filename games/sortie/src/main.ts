import { ExitButton } from '@encore/shared/exit';
import { FullscreenSwitch } from '@encore/shared/fullscreen';
import { startLoop } from '@encore/shared/loop';
import { AudioEngine } from './audio/audio';
import { Input } from './core/input';
import { Display } from './core/scaling';
import { readTestMode } from './core/testmode';
import { Game } from './game';
import { DebugOverlay } from './ui/debug';
import { MISSION } from './world/stages';
import { validateMission } from './world/validate';
import { World } from './world/world';

const canvas = document.querySelector<HTMLCanvasElement>('#screen');
if (!canvas) throw new Error('Missing #screen canvas');

const display = new Display(canvas);
const game = new Game(
  new Input(),
  readTestMode(MISSION.length),
  new AudioEngine(),
  // F1 debug overlay: dev builds only.
  import.meta.env.DEV ? new DebugOverlay() : null,
);

// The arcade page. In a build it has to be given, because a game can also be published on its own.
const exit = new ExitButton(import.meta.env.VITE_MENU_URL ?? (import.meta.env.DEV ? 'http://localhost:5175/' : null));
const fullscreen = new FullscreenSwitch();

startLoop({
  update: () => game.update(),
  render: () => {
    game.render(display.ctx);
    display.present();
    exit.show(game.canExit);
    fullscreen.show(game.canExit);
  },
});

if (import.meta.env.DEV) {
  // Expose the game for inspection from the browser console.
  Object.assign(window, { game });
  // Report terrain problems (seams, impassable spots) in the console.
  for (const problem of validateMission(new World(MISSION))) console.warn(problem);
}
