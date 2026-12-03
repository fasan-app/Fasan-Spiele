// Vite-Bau: alles aus eigenen Dateien, keine fremden Server zur Laufzeit. Basis wie GitHub Pages (/Fasan-Spiele/).
import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  base: process.env.FASAN_BASE ?? '/Fasan-Spiele/',
  plugins: [svelte()],
  build: { target: 'es2022', sourcemap: true },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
