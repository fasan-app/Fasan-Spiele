// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Regelsätze (optionale Spieleinstellungen) für jedes Spiel. Ein Regelsatz besteht aus Feldern mit festen Werten.
// Er steckt im Partiekopf (netz/partie.ts: optionen), gilt damit für alle, die beitreten, und wird beim Start geprüft: Unbekannte
// Felder oder Werte lehnen die Partie ab (nie stillschweigend ändern). Gewertet wird nach Klasse: Entspricht der Regelsatz genau einer
// Vorlage, ist die Klasse der Name der Vorlage; jede andere Mischung ist „frei“ und kommt in keine Rangliste. MPL-2.0

export type Wert = string | number | boolean;
export type Regelsatz = Record<string, Wert>;
export interface Feld { werte: readonly Wert[]; standard: Wert }
export interface Varianten { felder: Record<string, Feld>; vorlagen: Record<string, Regelsatz> }

/** Klasse für freie Mischungen: wird nie gewertet. */
export const FREI = 'frei';

/** Prüft einen Regelsatz aus dem Partiekopf und ergänzt Standardwerte. Wirft bei unbekanntem Feld oder ungültigem Wert. */
export function bereinige(v: Varianten, roh: unknown): Regelsatz {
  if (roh !== undefined && roh !== null && (typeof roh !== 'object' || Array.isArray(roh))) throw new Error('Regelsatz ungültig');
  const r = (roh ?? {}) as Record<string, unknown>, aus: Regelsatz = {};
  for (const k of Object.keys(r)) if (!Object.hasOwn(v.felder, k)) throw new Error(`Unbekanntes Feld im Regelsatz: ${k}`);
  for (const [k, f] of Object.entries(v.felder)) {
    const w = Object.hasOwn(r, k) ? r[k] : f.standard;
    if (!f.werte.some((x) => x === w)) throw new Error(`Ungültiger Wert für ${k}`);
    aus[k] = w as Wert;
  }
  return aus;
}

export const gleich = (a: Regelsatz, b: Regelsatz) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]);

/** Wertungsklasse: Name der Vorlage, die genau passt, sonst „frei“. */
export function klasse(v: Varianten, satz: Regelsatz): string {
  for (const [name, vorlage] of Object.entries(v.vorlagen)) if (gleich(bereinige(v, vorlage), satz)) return name;
  return FREI;
}
export const gewertet = (k: string) => k !== FREI;
