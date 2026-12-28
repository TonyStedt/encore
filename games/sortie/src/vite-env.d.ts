/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The score server's /scores endpoint. Unset: high scores stay local. */
  readonly VITE_SCORES_URL?: string;
  /** The arcade page's address, for the exit button. Unset: no button, except in dev builds. */
  readonly VITE_MENU_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
