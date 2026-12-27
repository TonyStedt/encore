/** Entry point of `npm run manage`. The page itself is in page/. */
import bricoleClip from '../../site/starter/bricole-clip.png';
import bricole from '../../site/starter/bricole.png';
import escapadeClip from '../../site/starter/escapade-clip.png';
import escapade from '../../site/starter/escapade.png';
import games from '../../site/starter/games.json';
import sortieClip from '../../site/starter/sortie-clip.png';
import sortie from '../../site/starter/sortie.png';
import type { D1Database } from '../src/db.ts';
import { handle, type StarterGame } from './handler.ts';

const FILES: Record<string, { picture: ArrayBuffer; sheet: ArrayBuffer }> = {
  sortie: { picture: sortie, sheet: sortieClip },
  escapade: { picture: escapade, sheet: escapadeClip },
  bricole: { picture: bricole, sheet: bricoleClip },
};

const STARTER: StarterGame[] = games.map((game) => ({
  ...game,
  colours: [game.colours[0], game.colours[1]],
  picture: FILES[game.id].picture,
  clip: { ...game.clip, sheet: FILES[game.id].sheet },
}));

export default {
  fetch: (request: Request, env: { DB: D1Database }): Promise<Response> => handle(request, env.DB, STARTER),
};
