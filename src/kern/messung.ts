// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Messungen für Trainingsspiele (Reaktion, Gedächtnis …): Vortest, Training, Nachtest, Bilanz.
// Ehrlich (Recherche): Verbesserung gilt nur für genau diese Aufgabe; Reaktionszeiten sind nur auf demselben Gerät vergleichbar,
// darum wird jedes Ergebnis mit einer Gerätekennung gespeichert und die Bilanz nur innerhalb eines Geräts gezogen. MPL-2.0
import { anhaengen, lesen, schreiben } from './speicher';

export type Art = 'vortest' | 'training' | 'nachtest';
export interface Ergebnis { spiel: string; art: Art; wert: number; zeit: number; geraet: string; details?: Record<string, number>; einheit?: string; besser?: 'kleiner' | 'groesser' }
export interface Massstab { einheit: string; besser: 'kleiner' | 'groesser'; nachkomma?: number }

export async function geraetKennung(): Promise<string> {
  let g = await lesen<string>('geraet');
  if (!g) {
    g = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');
    await schreiben('geraet', g);
  }
  return g;
}

const schluessel = (spiel: string) => `ergebnisse/${spiel}`;
export async function speichern(e: Ergebnis): Promise<Ergebnis[]> { return anhaengen(schluessel(e.spiel), e); }
export async function ergebnisse(spiel: string): Promise<Ergebnis[]> { return (await lesen<Ergebnis[]>(schluessel(spiel))) ?? []; }

export interface Bilanz { vorher: number | null; nachher: number | null; bestes: number | null; aenderung: number | null; besser: boolean | null; anzahl: number }

/// Erster Vortest gegen letzten Nachtest (sonst letztes Training) auf diesem Gerät. aenderung in Prozent, positiv = besser.
export function bilanz(liste: Ergebnis[], geraet: string, m: Massstab): Bilanz {
  const eigene = liste.filter((e) => e.geraet === geraet);
  const vor = eigene.find((e) => e.art === 'vortest');
  const nach = [...eigene].reverse().find((e) => e.art === 'nachtest') ?? [...eigene].reverse().find((e) => e.art === 'training');
  const werte = eigene.map((e) => e.wert);
  const bestes = werte.length ? (m.besser === 'kleiner' ? Math.min(...werte) : Math.max(...werte)) : null;
  if (!vor || !nach || nach === vor) return { vorher: vor?.wert ?? null, nachher: null, bestes, aenderung: null, besser: null, anzahl: eigene.length };
  const roh = (nach.wert - vor.wert) / vor.wert * 100;
  const aenderung = m.besser === 'kleiner' ? -roh : roh;
  return { vorher: vor.wert, nachher: nach.wert, bestes, aenderung, besser: aenderung > 0, anzahl: eigene.length };
}

/// Median: robust gegen einzelne Ausreißer (verrutschter Finger, Ablenkung).
export function median(werte: number[]): number {
  const s = [...werte].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
