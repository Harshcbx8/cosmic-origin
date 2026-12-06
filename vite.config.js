import { defineConfig } from 'vite';

// GitHub Pages project site: https://harshcbx8.github.io/cosmic-origin/
// For Vercel/Netlify root deploy, set base to '/' (or VITE_BASE=/)
export default defineConfig({
  base: process.env.VITE_BASE || '/cosmic-origin/',
  server: {
    open: true,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets-built',
  },
});
