import { defineConfig } from 'vite';

export default defineConfig({
  base: '/Harsh-s-Portfolio/',
  server: {
    open: true,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets-built',
  },
});
