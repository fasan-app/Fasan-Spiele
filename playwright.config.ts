// Browser-Prüfung: baut nichts selbst, erwartet `dist/` (npm run build) und startet einen kleinen Server unter /Fasan-Spiele/.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4173/Fasan-Spiele/', locale: 'de-DE' },
  webServer: { command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173/Fasan-Spiele/', reuseExistingServer: true },
  projects: [
    { name: 'handy', use: { ...devices['Pixel 7'] } },
    // Handy: alle 3 Stile × hell/dunkel. Desktop und Firefox sind andere Breite/Motor, nicht anderer Stil: je zwei Stilkombinationen genügen
    { name: 'desktop', grep: /ruhe · hell|bauhaus · dunkel/, use: { viewport: { width: 1440, height: 900 } } },
    // Der Nutzer nutzt Firefox auf Android (05.12.): Gecko immer mitprüfen (Handy-Breite; isMobile kann Firefox in Playwright nicht)
    { name: 'firefox-handy', grep: /ruhe · hell|spieltisch · dunkel/, use: { browserName: 'firefox', viewport: { width: 393, height: 851 }, hasTouch: true } },
  ],
});
