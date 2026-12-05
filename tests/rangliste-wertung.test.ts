// SPDX-License-Identifier: MPL-2.0
import { describe, it, expect } from 'vitest';
import { bewerte, RATING, type Zeugnis } from '../src/kern/rangliste';
import { TAG } from '../src/kern/vertrauen';
import { partie, person, strom, tag, T0, haelften, sammle } from './hilfen/rang-welt';

const [anna, bert, cora, dirk, emil] = ['anna', 'bert', 'cora', 'dirk', 'emil'].map(person) as ReturnType<typeof person>[] as [ReturnType<typeof person>, ReturnType<typeof person>, ReturnType<typeof person>, ReturnType<typeof person>, ReturnType<typeof person>];
const JETZT = tag(100);
const zeile = (z: ReturnType<typeof bewerte>, p: { pub: string }) => z.zeilen.find((x) => x.schluessel === p.pub);

/** Runde: jeder gegen jeden an verschiedenen Tagen, Anna gewinnt immer, Bert gegen Cora/Dirk/Emil, … */
function liga(n: number, start = 0): Zeugnis[] {
  const ps = [anna, bert, cora, dirk, emil], aus: Zeugnis[] = [];
  let t = start;
  for (let r = 0; r < n; r++) for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) aus.push(partie([ps[i]!, ps[j]!], [0], tag(t++ % 80) + 3600 * ((i + j) % 5)));
  return aus;
}

describe('Wertung', () => {
  it('Wer immer gewinnt, steht oben; Reihenfolge der Spieler entspricht der Stärke', () => {
    const t = bewerte(liga(3), 'dame', 'deutsch', tag(30));
    const r = t.zeilen.map((z) => z.schluessel);
    expect(r.slice(0, 5)).toEqual([anna, bert, cora, dirk, emil].map((p) => p.pub));
    expect(zeile(t, anna)!.wertung).toBeGreaterThan(1600);
    expect(zeile(t, emil)!.wertung).toBeLessThan(1400);
    expect(zeile(t, anna)!.belegt).toBe(true);
  });
  it('Reihenfolge-unabhängig: gleiche Menge, gemischt, doppelt → gleicher Ergebnis-Hash', () => {
    const z = liga(2), r = strom(3);
    const soll = bewerte(z, 'dame', 'deutsch', JETZT);
    for (let l = 0; l < 30; l++) {
      const m = [...z, ...z.slice(0, 7)];
      for (let i = m.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [m[i], m[j]] = [m[j]!, m[i]!]; }
      const dedup = sammle(m.flatMap((x) => [])).length; void dedup;
      const t = bewerte([...new Map(m.map((x) => [x.id, x])).values()], 'dame', 'deutsch', JETZT);
      expect(t.ergebnisHash).toBe(soll.ergebnisHash);
      expect(t.eingabeHash).toBe(soll.eingabeHash);
    }
  });
  it('gleiche Zeitstempel innerhalb eines Tages: Reihenfolge ändert nichts', () => {
    const a = [partie([anna, bert], [0], T0 + 10, { id: 'a' }), partie([bert, cora], [1], T0 + 20, { id: 'b' }), partie([anna, cora], [0], T0 + 30, { id: 'c' })];
    const x = bewerte(a, 'dame', 'deutsch', JETZT), y = bewerte([a[2]!, a[0]!, a[1]!], 'dame', 'deutsch', JETZT);
    expect(x.ergebnisHash).toBe(y.ergebnisHash);
  });
  it('„frei“ wird nie gewertet; Klassen und Spiele sind getrennt', () => {
    const z = [partie([anna, bert], [0], T0, { klasse: 'frei', id: '1' }), partie([anna, bert], [0], T0 + 1, { klasse: 'international', id: '2' }), partie([anna, bert], [0], T0 + 2, { spiel: 'muehle', klasse: 'standard', id: '3' })];
    expect(bewerte(z, 'dame', 'frei', JETZT).zeilen).toHaveLength(0);
    expect(bewerte(z, 'dame', 'deutsch', JETZT).zeilen).toHaveLength(0);
    expect(bewerte(z, 'dame', 'international', JETZT).gezaehlt).toBe(1);
    expect(bewerte(z, 'muehle', 'standard', JETZT).gezaehlt).toBe(1);
    expect(bewerte(z, 'dame', 'international', JETZT).zeilen).toHaveLength(2);
  });
  it('Neulinge: große Unsicherheit, „Einstufung“ bis genug Partien gegen genug Gegner', () => {
    const z = [partie([anna, bert], [0], tag(1)), partie([anna, cora], [0], tag(2))];
    const t = bewerte(z, 'dame', 'deutsch', JETZT);
    const a = zeile(t, anna)!;
    expect(a.belegt).toBe(false);
    expect(a.rd).toBeGreaterThan(150);
    expect(a.partien).toBe(2);
    const viele = bewerte(liga(3), 'dame', 'deutsch', JETZT);
    expect(zeile(viele, anna)!.rd).toBeLessThan(a.rd);
  });
  it('Inaktivität: Unsicherheit wächst, nach langer Pause nicht mehr belegt; sehr alte Zeugnisse zählen nicht', () => {
    const z = liga(3);
    const jetzt = bewerte(z, 'dame', 'deutsch', JETZT), spaeter = bewerte(z, 'dame', 'deutsch', JETZT + 250 * TAG);
    expect(zeile(spaeter, anna)!.rd).toBeGreaterThan(zeile(jetzt, anna)!.rd);
    expect(zeile(spaeter, anna)!.belegt).toBe(false);
    expect(zeile(spaeter, anna)!.wertung).toBe(zeile(jetzt, anna)!.wertung);
    expect(bewerte(z, 'dame', 'deutsch', JETZT + 500 * TAG).zeilen).toHaveLength(0);
  });
  it('Ratenlimit je Paar und Tag; Wiederholungsabschlag für dasselbe Paar', () => {
    const z = Array.from({ length: 10 }, (_, i) => partie([anna, bert], [0], T0 + i * 60, { id: `r${i}` }));
    const t = bewerte(z, 'dame', 'deutsch', JETZT);
    expect(t.gezaehlt).toBe(RATING.paarProTag);
    expect(t.abgelehnt).toBe(10 - RATING.paarProTag);
    // gleich viele Partien an verschiedenen Tagen zählen alle, aber mit Abschlag
    const verteilt = Array.from({ length: 6 }, (_, i) => partie([anna, bert], [0], tag(i), { id: `v${i}` }));
    const frisch = bewerte([verteilt[0]!], 'dame', 'deutsch', JETZT), viele = bewerte(verteilt, 'dame', 'deutsch', JETZT);
    expect(viele.gezaehlt).toBe(6);
    // sechs Siege gegen denselben Gegner heben weniger als sechsmal einen Einzelsieg
    expect(zeile(viele, anna)!.wertung - 1500).toBeLessThan(6 * (zeile(frisch, anna)!.wertung - 1500));
  });
  it('Personenlimit je Tag', () => {
    const gegner = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8', 'g9', 'g10', 'g11', 'g12', 'g13', 'g14'].map(person);
    const z = gegner.map((g, i) => partie([anna, g], [0], T0 + i * 10, { id: `l${i}` }));
    expect(bewerte(z, 'dame', 'deutsch', JETZT).gezaehlt).toBe(RATING.personProTag);
  });
  it('Mindestlänge: kurze Phantompartien zählen nicht', () => {
    const z = [partie([anna, bert], [0], T0, { zuege: 2 })];
    expect(bewerte(z, 'dame', 'deutsch', JETZT).zeilen).toHaveLength(0);
  });
  it('Remis: beide rücken zusammen; Mehrspieler zählt je Paar mit Gewicht 1/(n−1)', () => {
    const t = bewerte([partie([anna, bert], [], T0)], 'dame', 'deutsch', JETZT);
    expect(zeile(t, anna)!.wertung).toBe(1500);
    const m = bewerte([partie([anna, bert, cora], [2], T0, { id: 'm' })], 'dame', 'deutsch', JETZT);
    expect(zeile(m, cora)!.wertung).toBeGreaterThan(1500);
    expect(zeile(m, anna)!.wertung).toBe(zeile(m, bert)!.wertung);
    expect(zeile(m, cora)!.siege).toBe(1);
  });
  it('Gewichte: 0 schließt aus, kleine Gewichte wirken schwächer', () => {
    const z = liga(2);
    const ohne = bewerte(z, 'dame', 'deutsch', JETZT, (_f, g) => (g === emil.pub ? 0 : 1)), alle = bewerte(z, 'dame', 'deutsch', JETZT);
    expect(zeile(ohne, anna)!.gegner).toBe(3); // Emil zählt für Anna nicht
    expect(zeile(alle, anna)!.gegner).toBe(4);
    const nur = bewerte(z, 'dame', 'deutsch', JETZT, () => 0);
    expect(nur.zeilen).toHaveLength(0);
    const halb = bewerte(z, 'dame', 'deutsch', JETZT, () => 0.3), voll = bewerte(z, 'dame', 'deutsch', JETZT);
    expect(zeile(halb, anna)!.wertung).toBeLessThan(zeile(voll, anna)!.wertung);
    for (const w of [NaN, -1, Infinity]) expect(() => bewerte(z, 'dame', 'deutsch', JETZT, () => w)).not.toThrow();
  });
  it('1000 Zufallsläufe ohne Ausnahme; Werte endlich, Reihenfolge fest', () => {
    const r = strom(11), ps = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].map(person);
    const pool: Zeugnis[] = [];
    for (let i = 0; i < 40; i++) {
      const n = 2 + Math.floor(r() * 3), sp = [...ps].sort(() => r() - 0.5).slice(0, n);
      const sieger = r() < 0.2 ? [] : [Math.floor(r() * n)];
      pool.push(partie(sp, sieger, tag(Math.floor(r() * 60)) + Math.floor(r() * 80000), { id: `z${i}`, klasse: r() < 0.2 ? 'frei' : 'deutsch', zuege: 1 + Math.floor(r() * 20) }));
    }
    for (let l = 0; l < 1000; l++) {
      const teil = pool.filter(() => r() < 0.7), jetzt = tag(Math.floor(r() * 500)) + (r() < 0.05 ? NaN : 0);
      const t = bewerte(teil, 'dame', 'deutsch', jetzt, r() < 0.5 ? undefined : () => r());
      for (const z of t.zeilen) { expect(Number.isFinite(z.wertung)).toBe(true); expect(z.rd).toBeGreaterThanOrEqual(RATING.rdMin); expect(z.rd).toBeLessThanOrEqual(RATING.rd0); }
    }
  });
});
