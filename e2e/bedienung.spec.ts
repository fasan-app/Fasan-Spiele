// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Bedien-Prüfung für jeden Bildschirm in jedem Stil, hell und dunkel:
// keine Seitenfehler, nichts ragt seitlich heraus, jedes Bedienelement ist mindestens 40 px groß (Ziel 48, kleine Zellen in Brettern
// ausgenommen), jeder Knopf hat einen Namen. Nur erfundene Daten. MPL-2.0
import { expect, test, type Page } from '@playwright/test';
import { SPIELE } from '../src/spiele/katalog';

const STILE = ['ruhe', 'spieltisch', 'bauhaus'] as const;
const WEGE = ['#/', '#/suche', '#/freunde', '#/ranglisten', '#/sammlung/alle', '#/sammlung/gemeinsam', '#/einstellungen', '#/statistik', ...SPIELE.map((s) => `#/spiel/${s.id}`)];
// Zellen in Spielbrettern dürfen kleiner sein (Minensuche, Fluten, Blöcke, Zahlentafel …), dort zählt die Brettgröße
const ZELLEN = '.feld, .zelle, .block, .lampe, .stein, .farbe, .taste, .b';

async function pruefe(page: Page, weg: string, nachStart = false) {
  const fehler: string[] = [];
  page.on('pageerror', (e) => fehler.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  if (!nachStart) {
    await page.goto(weg);
    await page.waitForFunction(() => (window as unknown as { fasanBereit?: number }).fasanBereit);
    await page.waitForTimeout(400);
  }
  const breite = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(breite[0], `${weg}: ragt seitlich heraus`).toBeLessThanOrEqual(breite[1]! + 1);
  const probleme = await page.evaluate((zellen) => {
    const aus: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('button, a[href], input, [role="radio"]')) {
      const r = el.getBoundingClientRect();
      if (!r.width || getComputedStyle(el).visibility === 'hidden' || el.closest('[aria-hidden="true"]')) continue;
      const name = (el.getAttribute('aria-label') || el.textContent || (el as HTMLInputElement).labels?.[0]?.textContent || '').trim();
      if (!name && el.tagName !== 'INPUT' && !el.matches(zellen)) aus.push(`ohne Namen: ${el.outerHTML.slice(0, 80)}`);
      if (!el.matches(zellen) && el.tagName !== 'INPUT' && (r.width < 40 || r.height < 40)) aus.push(`zu klein ${Math.round(r.width)}×${Math.round(r.height)}: ${name || el.className}`);
    }
    return aus;
  }, ZELLEN);
  expect(probleme, weg).toEqual([]);
  expect(fehler, weg).toEqual([]);
  // Spiele: Anleitung (V1) schließen, auf der Vorschaltseite (V2) „Spielen“ tippen und das Spiel selbst ebenso prüfen
  if (weg.startsWith('#/spiel/') && !nachStart) {
    const anleitung = page.locator('dialog[open] .fuss button');
    if (await anleitung.count()) { await anleitung.click(); await page.waitForTimeout(200); }
    const spielen = page.locator('.vorschalt .haupt');
    if (await spielen.count()) { await spielen.click(); await page.waitForTimeout(500); await pruefe(page, weg, true); }
  }
}

for (const stil of STILE) for (const hell of ['hell', 'dunkel'] as const) {
  test(`alle Bildschirme · ${stil} · ${hell}`, async ({ page }) => {
    test.setTimeout(300_000); // jedes Spiel zweimal: Vorschaltseite und Spiel selbst
    await page.addInitScript(([s, h]) => {
      // Einstellungen vor dem Start setzen (über IndexedDB wäre langsamer; die App liest sie beim Start)
      (window as unknown as { __fasanTest?: object }).__fasanTest = { stil: s, hell: h };
    }, [stil, hell]);
    for (const w of WEGE) await pruefe(page, w);
  });
}
