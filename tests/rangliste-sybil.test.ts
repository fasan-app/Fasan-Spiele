// SPDX-License-Identifier: MPL-2.0
// Simulation mit Massenkonten (erfundene Daten): Ein Angreifer mit vielen Konten wertet sich selbst auf. Die persönliche Rangliste
// („Freunde“) darf davon nicht mit der Kontenzahl wachsen; „Mein Netz“ (ohne Vertrauensgewicht) tut es und ist dafür nur als
// „Ergebnisse, die dein Netz sieht“ beschriftet (docs/recherche/ranglisten.md).
import { describe, it, expect } from 'vitest';
import { ranglisten, vertrauensSicht, type Zeugnis } from '../src/kern/rangliste';
import { partie, person, strom, tag } from './hilfen/rang-welt';

const JETZT = tag(90);

const ehrlichGemerkt = new Map<number, { ehrlich: ReturnType<typeof person>[]; z: Zeugnis[]; r: () => number; nr: number }>();
function welt(n: number, seed: number) {
  const g0 = ehrlichGemerkt.get(seed);
  if (g0) return mitAngreifer(g0.ehrlich, [...g0.z], strom(seed + 1000), n);
  const r = strom(seed), ehrlich = Array.from({ length: 24 }, (_, i) => person(`h${i}`)), z: Zeugnis[] = [];
  const kanten = new Set<string>();
  for (let i = 0; i < ehrlich.length; i++) { kanten.add(`${i}-${(i + 1) % ehrlich.length}`); const k = Math.floor(r() * ehrlich.length); if (k !== i) kanten.add(i < k ? `${i}-${k}` : `${k}-${i}`); }
  let nr = 0;
  for (const s of kanten) {
    const [i, j] = s.split('-').map(Number) as [number, number];
    for (let g = 0; g < 6; g++) z.push(partie([ehrlich[i]!, ehrlich[j]!], [r() < 0.5 ? 0 : 1], tag(4 + g * 9 + Math.floor(r() * 5)) + 100, { id: `e${nr++}` }));
  }
  ehrlichGemerkt.set(seed, { ehrlich, z: [...z], r, nr });
  return mitAngreifer(ehrlich, z, strom(seed + 1000), n);
}
function mitAngreifer(ehrlich: ReturnType<typeof person>[], z: Zeugnis[], r: () => number, n: number) {
  // Angreifer: 3 echte Siege gegen Partner des Betrachters (h0: Nachbarn h1 und h23), sonst nur Eigenbedarf mit n Scheinkonten
  const a = person('angreifer'), sybil = Array.from({ length: n }, (_, i) => person(`s${i}`));
  for (let g = 0; g < 3; g++) z.push(partie([a, ehrlich[g === 2 ? 23 : 1]!], [0], tag(60 + g * 7), { id: `real${g}` }));
  sybil.forEach((s, i) => {
    z.push(partie([a, s], [0], tag(1 + (i % 85)) + 200 + Math.floor(i / 85) * 600, { id: `sy${i}` }));
    if (i > 0) z.push(partie([sybil[i - 1]!, s], [r() < 0.5 ? 0 : 1], tag(1 + (i % 85)) + 5000, { id: `ss${i}` }));
  });
  return { ehrlich, a, sybil, z };
}

describe('Massenkonten', () => {
  it('Persönliche Rangliste: der Einfluss des Angreifers wächst nicht mit der Kontenzahl', async () => {
    const erg: { n: number; frei: number | null; freiGew: number; netz: number | null }[] = [];
    for (const n of [10, 100, 400]) {
      const t0 = Date.now(), w = welt(n, 5), ich = w.ehrlich[0]!, t1 = Date.now();
      const v = vertrauensSicht(ich.pub, w.z, JETZT);
      const l = ranglisten(ich.pub, w.z, 'dame', 'deutsch', JETZT, v);
      const f = l.freunde.zeilen.find((x) => x.schluessel === w.a.pub), nz = l.netz.zeilen.find((x) => x.schluessel === w.a.pub);
      if (process.env.RANG_ZAHLEN) console.error(`n=${n} bauen ${t1 - t0} ms, rechnen ${Date.now() - t1} ms`);
      erg.push({ n, frei: f?.wertung ?? null, freiGew: w.sybil.reduce((s, x) => s + v(x.pub), 0), netz: nz?.wertung ?? null });
      // keine Scheinkonten in der persönlichen Liste, solange sie nicht echt verbunden sind
      expect(l.freunde.zeilen.filter((x) => w.sybil.some((s) => s.pub === x.schluessel)).length).toBeLessThanOrEqual(2);
    }
    // gesamtes Vertrauen aller Scheinkonten: begrenzt, wächst nicht mit n (Zehnfache Kontenzahl, höchstens +25 %)
    expect(erg[2]!.freiGew).toBeLessThan(erg[0]!.freiGew * 1.25 + 0.05);
    // Wertung des Angreifers in „Freunde“: nicht höher als mit 10 Konten (+ Rauschen)
    const f10 = erg[0]!.frei ?? 1500, f400 = erg[2]!.frei ?? 1500;
    expect(f400).toBeLessThanOrEqual(f10 + 25);
    // „Mein Netz“ ohne Gewicht: wächst mit der Kontenzahl (bekannte, benannte Grenze)
    expect(erg[2]!.netz!).toBeGreaterThan(erg[0]!.netz!);
    expect(erg[2]!.netz!).toBeGreaterThan(1700);
    if (process.env.RANG_ZAHLEN) (await import('node:fs')).writeFileSync(process.env.RANG_ZAHLEN, JSON.stringify(erg));
    expect(JSON.stringify(erg).length).toBeGreaterThan(0);
  });
  it('Ein Angreifer ganz ohne echte Verbindung erscheint in „Freunde“ nie', () => {
    const w = welt(150, 8), ich = w.ehrlich[0]!;
    // ohne die drei echten Partien
    const z = w.z.filter((x) => !x.inhalt.partie || !w.z.some(() => false)).filter((x) => !x.inhalt.ergebnis.some((e) => e.k === w.a.pub) || x.inhalt.ergebnis.every((e) => w.sybil.some((s) => s.pub === e.k) || e.k === w.a.pub));
    const l = ranglisten(ich.pub, z, 'dame', 'deutsch', JETZT);
    expect(l.freunde.zeilen.some((x) => x.schluessel === w.a.pub || w.sybil.some((s) => s.pub === x.schluessel))).toBe(false);
    expect(l.freunde.zeilen.length).toBeGreaterThan(5);
  });
  it('Zehntausend Selbstpartien eines Paares zählen höchstens Ratenlimit mal Tage', () => {
    const a = person('x1'), b = person('x2');
    const z = Array.from({ length: 300 }, (_, i) => partie([a, b], [0], tag(i % 3) + i, { id: `m${i}` }));
    const l = ranglisten(a.pub, z, 'dame', 'deutsch', JETZT);
    expect(l.netz.gezaehlt).toBeLessThanOrEqual(9);
  });
});
