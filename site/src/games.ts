/** Where the page's games come from: the score server, else the list as last seen, else the starter games. */
import { parseListedGames, type ListedGame } from '@encore/shared/listing';

/** Give up on the server after this long, ms. */
const TIMEOUT_MS = 8000;
const STORAGE_KEY = 'encore.games.v1';

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

export class GameList {
  private readonly url: string | null;
  private readonly starter: readonly ListedGame[];
  private readonly storage: Storage | null;

  constructor(url: string | null, starter: readonly ListedGame[], storage: Storage | null) {
    this.url = url;
    this.starter = starter;
    this.storage = storage;
  }

  /** What can be shown at once. */
  saved(): readonly ListedGame[] {
    try {
      const games = parseListedGames(JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? 'null'));
      if (games?.length) return games;
    } catch {
      // Unreadable: the same as nothing saved.
    }
    return this.starter;
  }

  /** The list as it is now. Throws if the server can't be reached or doesn't have one. */
  async load(): Promise<readonly ListedGame[]> {
    if (!this.url) return this.starter;
    const response = await fetch(this.url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`Game list: HTTP ${response.status}`);
    const games = parseListedGames(await response.json());
    if (!games) throw new Error('Game list: not a list');
    // Nothing has been added yet.
    if (!games.length) return this.starter;
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(games));
    } catch {
      // Full or blocked: only the next visit without a server is worse off.
    }
    return games;
  }
}

/** The browser's storage, or null where it is blocked. */
export function browserStorage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}
