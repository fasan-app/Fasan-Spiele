// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vertrauen (A30): Typen und Stellschrauben. Reines Modul, keine Oberfläche, kein Netz. MPL-2.0
import type { Ereignis } from '../../netz/nostr';

/// Öffentlicher Schlüssel als Hex (64 Zeichen), wie in Nostr.
export type Schluessel = string;

export const TAG = 86400;

/// Ereignisarten (frei gewählt im regulären Bereich; vor Veröffentlichung gegen NIP-Liste prüfen).
export const ART = { zeugnis: 7470, buergschaft: 7471, meldung: 7472, einspruch: 7473, entlastung: 7474 } as const;

/// Gegenseitig signierte Partie: zwei Ereignisse, je eines pro Seite, gleiche Partie-Kennung, jede Seite nennt die andere im p-Tag.
export interface Zeugnis { a: Ereignis; b: Ereignis }

/// Eine bereits geprüfte, gegenseitig bestätigte Partie zwischen zwei verschiedenen Schlüsseln (x < y). Quelle: Partie-Zeugnisse der
/// Rangliste (kern/rangliste/zeugnis.ts, Ereignisart 7490); dort sind Signaturen, Vollständigkeit und Doppelte schon geprüft.
export interface Partie { x: Schluessel; y: Schluessel; partie: string; zeit: number; schluessel: string; ids: readonly string[] }

/// Alles, was ein Gerät kennt. Wird nur gelesen, nie verändert.
export interface Daten {
  zeugnisse: readonly Zeugnis[];
  /// Zusätzlich: geprüfte Partien aus Partie-Zeugnissen (Rangliste). Zählen wie Zeugnisse (gleiche Deckel, gleicher Verfall).
  /// Nur Daten übergeben, die `sammle()` aus kern/rangliste/zeugnis.ts geliefert hat; hier wird nicht erneut geprüft.
  partien?: readonly Partie[];
  buergschaften: readonly Ereignis[];
  meldungen: readonly Ereignis[];
  einsprueche: readonly Ereignis[];
  entlastungen: readonly Ereignis[];
  /// Optional: wann DIESES Gerät ein Ereignis zuerst gesehen hat (id → Sekunden). Wirksame Zeit = später von created_at und Eingang,
  /// damit Rückdatieren (um Tagesdeckel und Verfall zu umgehen) nichts bringt. Fehlt ein Eintrag, gilt created_at.
  eingang?: ReadonlyMap<string, number>;
}

export const leereDaten = (): Daten => ({ zeugnisse: [], buergschaften: [], meldungen: [], einsprueche: [], entlastungen: [] });

export interface Parameter {
  // Vertrauensnetz
  halbwertPartie: number; // Sekunden: so schnell verfällt der Wert einer Partie
  halbwertBuergschaft: number;
  maxAlter: number; // Ältere Zeugnisse zählen nicht mehr
  kanteSaettigung: number; // Summe gewichteter Partien, ab der eine Kante voll (1.0) zählt
  paarProTag: number; // Höchstens so viele Partien zwischen zwei Personen zählen pro Tag
  personProTag: number; // Höchstens so viele Partien zählen pro Person und Tag
  buergenMax: number; // So viele Bürgschaften zählen je Bürge (die neuesten)
  buergGewicht: number;
  daempfung: number; // Dämpfung wie Personalized PageRank (Weitergabe-Anteil je Schritt)
  runden: number;
  minAusgang: number; // Wer wenig Kanten hat, gibt nicht seine ganze Masse weiter (verhindert, dass eine einzelne Kante alles überträgt)
  schritte: number; // Datenschutz: nur Kanten bis zu so vielen Schritten vom Betrachter (siehe ausschnitt)
  // Einstufung
  neuSchwelle: number; // unter diesem Vertrauen gilt ein Schlüssel als „neu“
  unabhaengig: number; // Kantengewicht, ab dem zwei Meldende als verbunden gelten
  schwellen: readonly [number, number, number]; // Meldelast für Stufe 1, 2, 3
  mindestStimmen: readonly [number, number, number]; // unabhängige Gruppen für Stufe 1, 2, 3
  schwankung: number; // ±Anteil, um den die Schwellen je Betrachter abweichen
  meldeMaxAlter: number;
  meldeHalbwert: number;
  meldeBudget: number; // gleichzeitig offene (unbestätigte) Meldungen je Melder
  budgetFenster: number;
  frist: number; // so lange hat eine Meldung Zeit, bestätigt zu werden
  fehlHalbwert: number;
  fehlStrafe: number; // Gewicht des Melders = 1 / (1 + fehlStrafe · Fehlmeldungen)
  buergenAnteil: number; // Anteil, den ein Bürge vom Stufenwert des Eingeladenen verliert
  abzugMax: number;
  entlastung: number; // Gewicht von Entlastungen gegenüber Meldungen (nur nach Einspruch)
}

export const STANDARD: Readonly<Parameter> = {
  halbwertPartie: 60 * TAG,
  halbwertBuergschaft: 180 * TAG,
  maxAlter: 365 * TAG,
  kanteSaettigung: 4,
  paarProTag: 2,
  personProTag: 6,
  buergenMax: 8,
  buergGewicht: 0.6,
  daempfung: 0.8,
  runden: 40,
  minAusgang: 3,
  schritte: 2,
  neuSchwelle: 0.04,
  unabhaengig: 0.4,
  schwellen: [1.2, 2.4, 4],
  mindestStimmen: [2, 3, 4],
  schwankung: 0.15,
  meldeMaxAlter: 90 * TAG,
  meldeHalbwert: 21 * TAG,
  meldeBudget: 3,
  budgetFenster: 30 * TAG,
  frist: 14 * TAG,
  fehlHalbwert: 60 * TAG,
  fehlStrafe: 0.5,
  buergenAnteil: 0.5,
  abzugMax: 0.9,
  entlastung: 0.75,
};

export type Stufe = 0 | 1 | 2 | 3;

/// Was ein Betrachter einer Person erlaubt.
export interface Rechte {
  freundschaftsanfrage: boolean; // darf Fremden Anfragen schicken
  buzzerGegenFremde: boolean;
  raeumeMitFremden: boolean;
  nurFreunde: boolean; // Stufe 3: nur noch mit Freunden
}

export interface Einstufung {
  schluessel: Schluessel;
  stufe: Stufe;
  neu: boolean; // Probezeit: gleiche Rechte wie Stufe 1, bis genug Vertrauen da ist
  vertrauen: number; // 0..1 aus Sicht des Betrachters
  meldelast: number;
  stimmen: number; // unabhängige Gruppen unter den Meldenden
  rechte: Rechte;
}

export function rechteFuer(stufe: Stufe, neu: boolean): Rechte {
  const s = neu && stufe < 1 ? 1 : stufe;
  return { freundschaftsanfrage: s === 0, buzzerGegenFremde: s === 0, raeumeMitFremden: s <= 1, nurFreunde: s >= 3 };
}
