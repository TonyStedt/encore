import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the build works from any folder: GitHub Pages
  // serves it under /encore/bricole/, and a zip upload (e.g. itch.io) works too.
  base: './',
  server: { open: false, port: 5176, strictPort: true },
  build: { target: 'es2022' },
});
