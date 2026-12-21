// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Bedien-Prüfung für jeden Bildschirm in jedem Stil, hell und dunkel:
// keine Seitenfehler, nichts ragt seitlich heraus, jedes Bedienelement ist mindestens 40 px groß (Ziel 48, kleine Zellen in Brettern
// ausgenommen), jeder Knopf hat einen Namen. Nur erfundene Daten. MPL-2.0
import { expect, test, type Page } from '@playwright/test';
import { SPIELE } from '../src/spiele/katalog';

const STILE = ['ruhe', 'spieltisch', 'bauhaus'] as const;
const RAHMEN = ['#/', '#/suche', '#/freunde', '#/ranglisten', '#/sammlung/alle', '#/sammlung/gemeinsam', '#/einstellungen', '#/statistik'];
// E2E_WEGE: "alle" (Standard), "keine" (nur Start) oder Spiel-Kennungen mit Komma (scripts/e2e-betroffen.mjs); so prüft jede Änderung nur, was sie berührt
const AUSWAHL = process.env.E2E_WEGE || 'alle';
const SPIELWEGE = SPIELE.map((s) => s.id);
const WEGE = AUSWAHL === 'alle' ? [...RAHMEN, ...SPIELWEGE.map((i) => `#/spiel/${i}`)]
  : ['#/', ...AUSWAHL.split(',').filter((i) => SPIELWEGE.includes(i)).map((i) => `#/spiel/${i}`)];
// Zellen in Spielbrettern dürfen kleiner sein (Minensuche, Fluten, Blöcke, Zahlentafel …), dort zählt die Brettgröße
const ZELLEN = '.feld, .zelle, .block, .lampe, .stein, .farbe, .taste, .b';
/** Spiele, die vollständig auf einen Handybildschirm passen müssen (Brett/Rad mit Bedienleiste unten) */
const PASSEN = ['sperrsteine', 'gluecksrad', 'zufallsrad', 'vier', 'dame', 'muehle'];

async function pruefe(page: Page, weg: string, nachStart = false) {
  const fehler: string[] = [];
  page.on('pageerror', (e) => fehler.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  if (!nachStart) {
    await page.goto(weg);
    await page.waitForFunction(() => (window as unknown as { fasanBereit?: number }).fasanBereit);
    await page.waitForTimeout(150);
  }
  const breite = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  expect(breite[0], `${weg}: ragt seitlich heraus`).toBeLessThanOrEqual(breite[1]! + 1);
  // Auch der Spielrahmen selbst darf nie seitlich scrollen (Nutzer 20.12.: gedrehtes Rad machte ihn breiter)
  const rahmen = await page.evaluate(() => { const r = document.querySelector('.rahmen'); return r ? [r.scrollWidth, r.clientWidth] : [0, 0]; });
  expect(rahmen[0], `${weg}: Spielrahmen scrollt seitlich`).toBeLessThanOrEqual(rahmen[1]! + 1);
  // Brett- und Radspiele passen ohne Scrollen auf den Bildschirm, die Bedienleiste liegt sichtbar unten (Nutzer 21.12.: Knöpfe fielen
  // ohne Vollbild aus dem Bild). Geprüft wird das laufende Spiel auf dem kleinsten Handy (360 × 600).
  if (nachStart && PASSEN.some((p) => weg === `#/spiel/${p}`)) {
    const groesse = page.viewportSize();
    if (groesse && groesse.width < 500) {
      await page.setViewportSize({ width: 360, height: 600 }); await page.waitForTimeout(250);
      const lage = await page.evaluate(() => { const r = document.querySelector('.rahmen')!; return { scroll: r.scrollHeight - r.clientHeight }; });
      expect(lage.scroll, `${weg}: Spiel passt nicht auf 360 × 600 (Rahmen scrollt um ${lage.scroll} px)`).toBeLessThanOrEqual(1);
      await page.setViewportSize(groesse);
    }
  }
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
    if (await anleitung.count()) { await anleitung.click(); await page.waitForTimeout(100); }
    const spielen = page.locator('.vorschalt .haupt');
    if (await spielen.count()) { await spielen.click(); await page.waitForTimeout(250); await pruefe(page, weg, true); }
  }
}

// Eine Prüfung je Bildschirm (statt einer langen Schleife): läuft auf allen Kernen und zeigt genau, welcher Bildschirm scheitert.
for (const stil of STILE) for (const hell of ['hell', 'dunkel'] as const) for (const weg of WEGE) {
  test(`${stil} · ${hell} · ${weg}`, async ({ page }) => {
    test.setTimeout(60_000); // Vorschaltseite und Spiel selbst
    await page.addInitScript(([s, h]) => {
      // Einstellungen vor dem Start setzen (über IndexedDB wäre langsamer; die App liest sie beim Start)
      (window as unknown as { __fasanTest?: object }).__fasanTest = { stil: s, hell: h };
    }, [stil, hell]);
    await pruefe(page, weg);
  });
}
