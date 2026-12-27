/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The list of games on the score server, e.g. https://arcade-scores.example.workers.dev/games. */
  readonly VITE_GAMES_URL?: string;
}
