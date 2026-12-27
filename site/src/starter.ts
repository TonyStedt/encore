/** The games the page comes with, shown until the score server has answered once. */
import type { ListedGame } from '@encore/shared/listing';
import escapadeClip from '../starter/escapade-clip.png';
import escapade from '../starter/escapade.png';
import games from '../starter/games.json';
import sortieClip from '../starter/sortie-clip.png';
import sortie from '../starter/sortie.png';

const FILES: Record<string, { picture: string; sheet: string }> = {
  sortie: { picture: sortie, sheet: sortieClip },
  escapade: { picture: escapade, sheet: escapadeClip },
};

export const STARTER: readonly ListedGame[] = games.map((game) => ({
  ...game,
  colours: [game.colours[0], game.colours[1]],
  picture: FILES[game.id].picture,
  clip: { ...game.clip, sheet: FILES[game.id].sheet },
  best: null,
}));
