// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Quiz-Fragen: Sammlung aller Themen (Fragen liegen nach Thema getrennt in daten/), Mischen, Punkte. Regeln: siehe bau.ts. MPL-2.0
import { NATUR } from './daten/natur';
import { GELD } from './daten/geld';
import { POLITIK } from './daten/politik';
import { GESELLSCHAFT } from './daten/gesellschaft';
import { UMWELT } from './daten/umwelt';
import { ZUFALL } from './daten/zufall';
import type { Frage } from './bau';
export * from './bau';

export const FRAGEN: Frage[] = [...NATUR, ...GELD, ...POLITIK, ...GESELLSCHAFT, ...UMWELT, ...ZUFALL];

/** Antworten in neuer Reihenfolge; „richtig“ zeigt danach auf dieselbe Antwort. So lernt niemand die Position. Feste Reihenfolge bleibt. */
export function mischeAntworten(f: Frage, mische: <T>(a: T[]) => T[]): Frage {
  if (f.fest) return f;
  const reihe = mische(f.antworten.map((_, k) => k));
  return { ...f, antworten: reihe.map((k) => f.antworten[k]!), richtig: reihe.indexOf(f.richtig) };
}

/** Sicherheit 50–100 %: richtig gibt mehr, je sicherer; falsch kostet mehr, je sicherer (fördert ehrliches Einschätzen). */
export function punkte(richtig: boolean, sicher: number): number {
  const s = Math.max(0.5, Math.min(1, sicher));
  return Math.round(100 * (richtig ? s : -(s - 0.5) * 2)) || 0;
}
/** Tempo-Bonus: bis zu 50 Punkte, linear in der Restzeit (nur bei richtiger Antwort und eingeschaltetem Zeitdruck). */
export function tempoBonus(rest: number, gesamt: number): number {
  return Math.round(50 * Math.max(0, Math.min(1, rest / gesamt)));
}
