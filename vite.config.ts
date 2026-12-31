import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The site is deployed as a project on GitHub Pages under /appdoze/.
// Override with VITE_BASE=/ when serving from a root domain.
export default defineConfig({
  base: process.env.VITE_BASE || '/appdoze/',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173
  },
  preview: {
    host: '127.0.0.1',
    port: 4173
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1800
  }
});
