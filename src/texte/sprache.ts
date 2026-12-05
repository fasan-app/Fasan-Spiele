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
/**
 * Sprache bestimmen: gewählt, sonst die des Geräts (erste fertig übersetzte), sonst Deutsch. „qps“ (Pseudosprache) nur auf ausdrücklichen Wunsch,
 * sie ist nie in der Auswahl. Ohne Browser (Tests in Node) immer Deutsch, damit die Prüfungen nicht von der Umgebung abhängen.
 */
export function waehleSprache(wahl: string | null | undefined, geraet: readonly string[] = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : []): string {
  const fertig = SPRACHEN.filter((x) => x.fertig).map((x) => x.code);
  if (wahl && wahl !== 'system' && (fertig.includes(wahl) || wahl === 'qps')) return wahl;
  return geraet.map((l) => l.slice(0, 2).toLowerCase()).find((l) => fertig.includes(l)) ?? 'de';
}
/** Schlüssel, unter dem die gewählte Sprache zusätzlich synchron im Browser liegt (die Einstellungen selbst kommen erst nach einem asynchronen Lesen). */
export const SPRACHE_MERKEN = 'fasan.sprache';
function anfang(): string {
  if (typeof window === 'undefined') return 'de';
  let wahl: string | null = null;
  try { wahl = localStorage.getItem(SPRACHE_MERKEN); } catch { /* Speicher gesperrt: Gerätesprache */ }
  return waehleSprache(wahl);
}
/**
 * Aktive Sprache. Schon beim Laden dieses Moduls aus Merkzettel und Gerätesprache gesetzt (vor dem ersten Bild, auch für Texte, die beim
 * Import entstehen); die Einstellungen bestätigen sie beim Start. Ein Wechsel lädt die App neu, darum ohne Svelte-Zustand. So laufen die
 * Texte auch in Node (Tests, Ende-zu-Ende-Prüfung).
 */
export const sprache = { code: anfang() };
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
/** Sprachcode für Intl (die Pseudosprache rechnet wie Deutsch). */
const ort = () => (sprache.code === 'qps' ? 'de' : sprache.code);
/** Zahl in der Schreibweise der Sprache (1.250 / 1,250) */
export const format = (x: string | number) => (typeof x === 'number' ? x.toLocaleString(ort()) : x);
/** Zahl mit fester Zahl an Nachkommastellen in der Schreibweise der Sprache (1,50 / 1.50) */
export const zahl = (x: number, nachkomma: number) => x.toLocaleString(ort(), { minimumFractionDigits: nachkomma, maximumFractionDigits: nachkomma });
/** Prozent mit Vorzeichen, ganzzahlig, in der Schreibweise der Sprache (+12 % / +12%); Eingabe in Prozent (12 = 12 %) */
export const prozent = (x: number) => new Intl.NumberFormat(ort(), { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(x / 100);
/** Großbuchstaben nach den Regeln der Sprache (nicht des Browsers: im Türkischen würde i zu İ) */
export const gross = (s: string) => s.toLocaleUpperCase(ort());
/** Datum ISO (2026-12-04) in der Schreibweise der Sprache */
export const datum = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString(sprache.code === 'qps' ? 'de' : sprache.code);

/** Maßeinheit aus einem Code (ms, s, felder …); unbekannte (ältere gespeicherte Texte) bleiben, wie sie sind. */
export const einheit = (code: string) => { const k = `einheit.${code}` as Schluessel; return k in de ? t(k) : code; };
