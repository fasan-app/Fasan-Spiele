// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Texte nach Schlüssel. Kein Oberflächentext steht im Code: t('quiz.start') sucht ihn in der Tabelle der aktiven
// Sprache (src/texte/<code>.ts). {0}, {1} … werden aus den Argumenten gefüllt. Mehrzahl: Schlüssel „x.eins“ und „x.mehr“, Aufruf tn('x', n).
// Fehlt ein Schlüssel: Englisch, dann Deutsch, sonst der Schlüssel selbst (sichtbar in Tests und Bildschirmfotos). Wie Split (docs/SPRACHEN.md). MPL-2.0
import { de } from './de';
import { en } from './en';
import { pseudo } from './pseudo';

export type Schluessel = keyof typeof de;
export type Tabelle = Partial<Record<Schluessel, string>>;
export interface Sprache {
  code: string;
  /** Name in der Sprache selbst (für die Sprachauswahl) */
  name: string;
  texte: Tabelle;
  /** ob n die Einzahl-Form bekommt; Sprachen mit mehr Formen bringen eine eigene Regel mit */
  eins: (n: number) => boolean;
  /** erst wählbar, wenn jede Zeile übersetzt ist (Test zählt die Lücken) */
  fertig: boolean;
}
const einsBeiEins = (n: number) => n === 1;
export const SPRACHEN: Sprache[] = [
  { code: 'de', name: 'Deutsch', texte: de, eins: einsBeiEins, fertig: true },
  { code: 'en', name: 'English', texte: en, eins: einsBeiEins, fertig: false },
  // Pseudosprache nur für Tests: Texte 40 % länger mit Akzenten, zeigt, wo das Layout zerfallen würde.
  { code: 'qps', name: 'Pseudo', texte: pseudo, eins: einsBeiEins, fertig: false },
];
/** Aktive Sprache. Wird einmal beim Start gesetzt (Einstellungen); ein Wechsel lädt die App neu, darum ohne Svelte-Zustand. So laufen die Texte auch in Node (Tests, Ende-zu-Ende-Prüfung). */
export const sprache = { code: 'de' };
const finde = (code: string) => SPRACHEN.find((s) => s.code === code) ?? SPRACHEN[0]!;

export function t(k: Schluessel, ...a: (string | number)[]): string {
  const text = finde(sprache.code).texte[k] ?? en[k] ?? de[k] ?? k;
  return a.length ? text.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < a.length ? format(a[Number(i)]!) : m)) : text;
}
type Basis<K> = K extends `${infer B}.eins` ? B : never;
/** Mehrzahl: tn('quiz.fragen', 3) → „3 Fragen“; {0} ist die Zahl, wenn keine Argumente folgen. */
export function tn(basis: Basis<Schluessel>, n: number, ...a: (string | number)[]): string {
  return t(`${basis}.${finde(sprache.code).eins(n) ? 'eins' : 'mehr'}` as Schluessel, ...(a.length ? a : [n]));
}
/** Zahl in der Schreibweise der Sprache (1.250 / 1,250) */
export const format = (x: string | number) => (typeof x === 'number' ? x.toLocaleString(sprache.code === 'qps' ? 'de' : sprache.code) : x);
/** Datum ISO (2026-12-04) in der Schreibweise der Sprache */
export const datum = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString(sprache.code === 'qps' ? 'de' : sprache.code);

/** Maßeinheit aus einem Code (ms, s, felder …); unbekannte (ältere gespeicherte Texte) bleiben, wie sie sind. */
export const einheit = (code: string) => { const k = `einheit.${code}` as Schluessel; return k in de ? t(k) : code; };
