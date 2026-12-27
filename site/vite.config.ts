import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths: GitHub Pages serves the page under /encore/.
  base: './',
  server: { open: false, port: 5175, strictPort: true },
  build: { target: 'es2022' },
});
