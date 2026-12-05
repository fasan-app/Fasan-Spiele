// Vite-Bau: alles aus eigenen Dateien, keine fremden Server zur Laufzeit. Basis wie GitHub Pages (/Fasan-Spiele/).
import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { execSync } from 'node:child_process';

const paket = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const commit = (process.env.GITHUB_SHA ?? (() => { try { return execSync('git rev-parse HEAD').toString(); } catch { return 'lokal'; } })()).trim().slice(0, 7);

/// Schreibt dist/sw-dateien.json: alle Dateien des Baus (ohne Quellkarten) und eine Version aus ihren Prüfsummen.
function swListe() {
  return {
    name: 'fasan-sw-liste',
    apply: 'build' as const,
    closeBundle() {
      const wurzel = 'dist', dateien: string[] = [], h = createHash('sha256');
      const lauf = (d: string) => { for (const n of readdirSync(d).sort()) { const p = join(d, n);
        if (statSync(p).isDirectory()) lauf(p);
        else if (!n.endsWith('.map') && n !== 'sw.js' && n !== 'sw-dateien.json') { dateien.push(relative(wurzel, p)); h.update(n).update(readFileSync(p)); } } };
      lauf(wurzel);
      const liste = ['./', ...dateien.filter((f) => f !== 'index.html')];
      writeFileSync(join(wurzel, 'sw-dateien.json'), JSON.stringify({ version: h.digest('hex').slice(0, 12), dateien: liste }));
    },
  };
}

export default defineConfig({
  base: process.env.FASAN_BASE ?? '/Fasan-Spiele/',
  plugins: [svelte(), swListe()],
  define: { __VERSION__: JSON.stringify(paket.version), __COMMIT__: JSON.stringify(commit), __GEBAUT__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
  build: { target: 'es2022', sourcemap: true },
  test: { environment: 'node', testTimeout: 120000, hookTimeout: 120000, include: ['tests/**/*.test.ts'], setupFiles: ['tests/hilfen/nur-lokal.ts'] },
});
