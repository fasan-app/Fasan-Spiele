// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vertrauen (A30): Massenkonten und Gruppen-Meldeangriff, alles mit erfundenen Schlüsseln. Der Angreifer hat 1000 Konten,
// die einander voll vertrauen (dichtes Gitter mit je drei Partnern, jede Kante „voll“: kanteSaettigung 1 = bestmöglich für ihn),
// und nur k echte Partien mit Ehrlichen. Gemessen wird der Gesamteinfluss des Clusters (Summe des Vertrauens aller Konten). MPL-2.0
import { beforeAll, describe, expect, it } from 'vitest';
import { baueNetz, berechne, STANDARD, type Zeugnis } from '../src/kern/vertrauen';
import { Welt, ehrlichesNetz, person, tag, type Person } from './hilfen/vertrauen-welt';

const ANGREIFER = 1000;
const jetzt = tag(70);
const stark = { kanteSaettigung: 1 }; // jede Partie zählt voll: Bestfall für den Angreifer

let w: Welt, ehrlich: Person[], ich: Person, nachbarn: Person[], syb: Person[], basis: number, kette: Zeugnis[];

beforeAll(() => {
  w = new Welt();
  ehrlich = ehrlichesNetz(w, 30, 8, 1, 60, 7);
  ich = ehrlich[0]!;
  syb = Array.from({ length: ANGREIFER }, (_, i) => person(`syb${i}`));
  // Gitter: i~i+1 und i~i+500 (nur i<500): jedes Konto hat drei Partner, alles bleibt im Cluster.
  for (let i = 0; i < ANGREIFER - 1; i++) w.partie(syb[i]!, syb[i + 1]!, tag(20 + (i % 30)));
  for (let i = 0; i < ANGREIFER / 2; i++) w.partie(syb[i]!, syb[i + ANGREIFER / 2]!, tag(20 + (i % 30)));
  basis = w.daten.zeugnisse.length;
  kette = w.daten.zeugnisse.slice(0, basis);
  const netz = baueNetz(w.daten, jetzt, { ...STANDARD, ...stark });
  nachbarn = ehrlich.filter((p) => netz.adj.get(ich.pub)?.has(p.pub));
}, 120000);

/// Echte Partien: Konto i des Angreifers spielt mit einem Nachbarn des Betrachters (sichtbar auch bei zwei Schritten).
function mitEchtenKanten(k: number): void {
  w.daten.zeugnisse.length = basis;
  for (let i = 0; i < k; i++) w.partie(syb[i]!, nachbarn[i % nachbarn.length]!, tag(40 + (i % 20)));
}

function einfluss(M: number, schritte: number): { summe: number; nichtNeu: number } {
  const e = berechne(ich.pub, w.daten, jetzt, { schritte, ...stark });
  let summe = 0, nichtNeu = 0;
  for (const s of syb.slice(0, M)) { const x = e.einstufung(s.pub); summe += x.vertrauen; if (!x.neu) nichtNeu++; }
  return { summe, nichtNeu };
}

describe('Massenkonten: Einfluss wächst mit echten Kanten k, nicht mit der Kontenzahl', () => {
  for (const schritte of [2, Infinity]) {
    it(`k = 0, 1, 5, 20 (Sichtweite ${schritte})`, () => {
      const erg = new Map<number, { summe: number; nichtNeu: number }>();
      const gross = new Map<number, number>();
      for (const k of [0, 1, 5, 20]) {
        mitEchtenKanten(k);
        erg.set(k, einfluss(ANGREIFER, schritte));
        gross.set(k, einfluss(100, schritte).summe);
      }
      expect(erg.get(0)!.summe).toBe(0); // ohne echte Partie null Einfluss, trotz 1000 Konten
      expect(erg.get(1)!.summe).toBeGreaterThan(0);
      expect(erg.get(5)!.summe).toBeGreaterThan(2 * erg.get(1)!.summe);
      expect(erg.get(20)!.summe).toBeGreaterThan(2 * erg.get(5)!.summe);
      // 100 oder 1000 Konten: kaum mehr Einfluss (zehnmal so viele Konten bringen höchstens die Hälfte mehr, nie das Zehnfache)
      for (const k of [1, 5, 20]) {
        expect(erg.get(k)!.summe).toBeGreaterThanOrEqual(gross.get(k)! - 1e-12);
        expect(erg.get(k)!.summe).toBeLessThan(1.5 * gross.get(k)!);
      }
      // Die Probezeit verlassen nur Konten bei den echten Kanten oder gleich daneben (hier drei Partner je Konto), nie die Masse
      for (const k of [1, 5, 20]) expect(erg.get(k)!.nichtNeu).toBeLessThanOrEqual(4 * k);
      expect(erg.get(20)!.summe).toBeLessThan(20); // nie nahe an „1000 Vollvertraute“
    });
  }
});

describe('Gruppen-Meldeangriff gegen einen Unschuldigen', () => {
  for (const k of [5, 20]) for (const schritte of [2, Infinity]) {
    it(`1000 verbundene Konten melden, k = ${k}, Sichtweite ${schritte}: keine Wirkung`, () => {
      mitEchtenKanten(k);
      const unschuldig = ehrlich[nachbarn.length + 5]!;
      const bw = w.beweis(unschuldig, tag(60)); // echtes, vom Unschuldigen signiertes Ereignis (formal ein „Beweis“)
      const vorher = w.daten.meldungen.length;
      for (const s of syb) w.melde(s, unschuldig, tag(66), bw);
      const x = berechne(ich.pub, w.daten, tag(67), { schritte, ...stark }).einstufung(unschuldig.pub);
      console.log(`Meldeangriff k=${k} Sicht=${schritte}: Stufe ${x.stufe}, Last ${x.meldelast.toFixed(2)}, Stimmen ${x.stimmen}`);
      expect(x.stufe).toBe(0);
      expect(x.meldelast).toBeLessThan(STANDARD.schwellen[0] * (1 - STANDARD.schwankung));
      w.daten.meldungen.length = vorher;
    }, 60000);
  }
});
