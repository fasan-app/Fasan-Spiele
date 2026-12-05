// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Wertung je Spiel und Klasse (Vorlage). Siege, Unentschieden, Niederlagen, Punktesumme und Partien liegen lokal;
// freie Regelsätze werden nie gebucht (kern/varianten.ts). Ohne Server: Jedes Gerät führt seine eigene Liste, Online-Ergebnisse
// kommen aus der gemeinsam geführten Zugkette. MPL-2.0
import { lesen, schreiben } from './speicher';
import { gewertet } from './varianten';

export interface Bilanz { siege: number; unentschieden: number; niederlagen: number; punkte: number; partien: number }
export type Ausgang = 'sieg' | 'unentschieden' | 'niederlage';
const leer = (): Bilanz => ({ siege: 0, unentschieden: 0, niederlagen: 0, punkte: 0, partien: 0 });

export const wertungSchluessel = (spiel: string, klasse: string) => `wertung/${spiel}/${klasse}`;
export async function bilanz(spiel: string, klasse: string): Promise<Bilanz> {
  return (await lesen<Bilanz>(wertungSchluessel(spiel, klasse))) ?? leer();
}
/** Bucht eine Partie. Freie Regelsätze werden nicht gewertet (Rückgabe null). */
export async function buchen(spiel: string, klasse: string, ausgang: Ausgang, punkte = 0): Promise<Bilanz | null> {
  if (!gewertet(klasse)) return null;
  const b = await bilanz(spiel, klasse);
  const n: Bilanz = { ...b, partien: b.partien + 1, punkte: b.punkte + Math.max(0, Math.round(punkte)) };
  if (ausgang === 'sieg') n.siege++; else if (ausgang === 'unentschieden') n.unentschieden++; else n.niederlagen++;
  await schreiben(wertungSchluessel(spiel, klasse), n);
  return n;
}
