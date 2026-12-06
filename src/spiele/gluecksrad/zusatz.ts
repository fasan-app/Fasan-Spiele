// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Glücksrad: Sonderfelder und Zusatzrunden (A28). Hier stehen die Zahlen, Fragen und Preise dazu.
// Belegt (de.wikipedia „Glücksrad (Spielshow)“, nur lesend, 05.12.): Vokal-Feld, Überraschungspreis (Sachpreis, nicht mehr zu verlieren),
// Risiko als Betrag mit Zweierfrage (richtig: gutgeschrieben, falsch: abgezogen), Risiko als verdecktes Feld (annehmen oder ablehnen;
// Verdoppelung, Totalverlust oder Geldgewinn), Bonusrunde (Tagessieger, 15 s, ERNSTL vorgegeben plus zwei Konsonanten und ein Vokal),
// Superspiel (fünf Begriffe, 90 s, je Kandidat 30 s, ERNSTL, Jackpot gleichmäßig an alle); Reihenfolge Superspiel vor Bonusrunde (Sat.1 1991).
// NICHT belegt, daher „eigene Festlegung, nicht aus dem Fernsehen“: alle Geldbeträge und Preise unten, wer nach einer Risiko-Frage
// oder einem Überraschungspreis weiterdreht, was „Guthaben“ beim verdeckten Feld heißt (hier: Rundengeld), die Verteilung der
// drei Ausgänge, wer im Superspiel beginnt, Gleichstand beim Tagessieger. MPL-2.0
import { RAETSEL, type Raetsel } from './raetsel';
import { Strom } from '../../kern/zufall';

/** Vorgegebene Buchstaben (belegt): fünf Konsonanten und ein Vokal. */
export const ERNSTL = ['E', 'R', 'N', 'S', 'T', 'L'];
/** Zeiten (belegt). Die Regeln kennen keine Uhr: Die Oberfläche misst und schickt bei Ablauf `bonusloesen` mit leerem Text bzw. `superzeit`. */
export const BONUS_SEKUNDEN = 15, SUPER_SEKUNDEN = 90, SUPER_BEGRIFFE = 5;
/** Je Kandidat im Superspiel: 90 s geteilt durch die Zahl der Kandidaten (bei drei Spielern 30 s, belegt; sonst eigene Festlegung). */
export const superSekunden = (n: number) => Math.floor(SUPER_SEKUNDEN / Math.max(1, n));
/** Zeitsignal (Regelsatzfeld „zeitsignal“): Im Fernsehen ertönt es, wenn ein Rätsel nach einer Zeit nicht gelöst ist (belegt: de.wikipedia); die Länge
 *  nennt keine Quelle. Eigene Festlegung: 240 Sekunden je Rätsel, gemessen von der Oberfläche (die Regeln haben keine Uhr, wie bei Bonusrunde und Superspiel). */
export const ZEITSIGNAL_SEKUNDEN = 240;
/** Eigene Festlegung, nicht aus dem Fernsehen: Beträge (S91: 1991 Sachpreise, im Superspiel Gold; ob und wie der Jackpot über Folgen wuchs, ist unbelegt). */
export const BONUS_GEWINN = 2000, SUPER_JACKPOT = 6000, RISIKO_GEWINN = 1000;

/** Überraschungspreise: Der Fernsehpreis ist ein Sachpreis. Hier zählt jeder Preis fest als Betrag aufs Konto (eigene Festlegung). */
export const PREISE = [{ text: 'gr.preis.0', wert: 400 }, { text: 'gr.preis.1', wert: 600 }, { text: 'gr.preis.2', wert: 800 }, { text: 'gr.preis.3', wert: 500 }] as const;

/** Ausgänge des verdeckten Risiko-Feldes (belegt: Verdoppeln, Totalverlust, bestimmter Geldgewinn); gleiche Wahrscheinlichkeit ist eigene Festlegung. */
export const AUSGAENGE = ['verdoppeln', 'verlust', 'gewinn'] as const;
export type Ausgang = (typeof AUSGAENGE)[number];

/** Zweierfrage: genau zwei Antworten, `richtig` zeigt auf die richtige (0 oder 1). Nur gesichertes Allgemeinwissen. */
export interface Frage { frage: string; antworten: [string, string]; richtig: 0 | 1 }
const F = (frage: string, a: string, b: string, richtig: 0 | 1): Frage => ({ frage, antworten: [a, b], richtig });
export const FRAGEN: Frage[] = [
  F('Welcher Fluss fließt durch Köln?', 'Rhein', 'Elbe', 0), F('Wie viele Beine hat eine Spinne?', '6', '8', 1),
  F('Wie heißt die Hauptstadt von Österreich?', 'Salzburg', 'Wien', 1), F('Welcher Planet ist der Sonne am nächsten?', 'Merkur', 'Mars', 0),
  F('Wie heißt der höchste Berg Deutschlands?', 'Brocken', 'Zugspitze', 1), F('Welches Tier ist ein Säugetier?', 'Hai', 'Delfin', 1),
  F('Wie heißt die Hauptstadt der Schweiz?', 'Bern', 'Zürich', 0), F('Wie lautet die chemische Formel von Wasser?', 'H2O', 'CO2', 0),
  F('Wer schrieb das Drama „Faust“?', 'Schiller', 'Goethe', 1), F('Welche Farbe entsteht aus Blau und Gelb?', 'Grün', 'Orange', 0),
  F('Wie heißt die größte Insel Deutschlands?', 'Sylt', 'Rügen', 1), F('In welchem Land steht der Eiffelturm?', 'Italien', 'Frankreich', 1),
  F('Wie viele Spieler hat eine Fußballmannschaft auf dem Feld?', '11', '9', 0), F('Welcher Vogel kann nicht fliegen?', 'Storch', 'Pinguin', 1),
  F('Wie heißt das Junge vom Pferd?', 'Fohlen', 'Kalb', 0), F('Wie heißt die Hauptstadt von Spanien?', 'Barcelona', 'Madrid', 1),
  F('Welches Gas brauchen wir zum Atmen?', 'Sauerstoff', 'Helium', 0), F('Wie viele Tage hat ein Schaltjahr?', '365', '366', 1),
  F('Welche Zahl ist eine Primzahl?', '7', '9', 0), F('Wer malte die „Mona Lisa“?', 'Michelangelo', 'Leonardo da Vinci', 1),
  F('Welches Metall ist bei Zimmertemperatur flüssig?', 'Quecksilber', 'Kupfer', 0), F('In welcher Stadt steht das Brandenburger Tor?', 'Hamburg', 'Berlin', 1),
  F('Wie heißt der größte Ozean der Erde?', 'Pazifik', 'Atlantik', 0), F('Welche Jahreszeit folgt auf den Winter?', 'Herbst', 'Frühling', 1),
  F('Wie viele Saiten hat eine normale Gitarre?', '6', '8', 0), F('Welches Tier ist ein Insekt?', 'Spinne', 'Biene', 1),
  F('Mit welchem Gas füllt man Ballons, die schweben?', 'Helium', 'Sauerstoff', 0), F('Wie heißt die Hauptstadt von Italien?', 'Mailand', 'Rom', 1),
  F('Wie viele Grad hat ein rechter Winkel?', '90', '180', 0), F('Welcher Kontinent ist der größte?', 'Afrika', 'Asien', 1),
];

/** Zufallsteil eines Zuges: 128 Bit als Hex, kommt online aus dem gemeinsamen Strom aller Geräte (mitZufall in regeln.ts). */
export const LOS = /^[0-9a-f]{32}$/;
export const KEIN_LOS = '0'.repeat(32);
export function losAus(strom: Strom): string {
  let h = '';
  for (let i = 0; i < 4; i++) h += strom.zahl(0x100000000).toString(16).padStart(8, '0');
  return h;
}
/** Aus dem Los wird ein eigener Strom: gleiches Los, gleiche Wahl auf jedem Gerät. */
export const losStrom = (los: string) => Strom.ausText(los);

/** Kurze Rätsel für Bonusrunde und Superspiel („Begriffe“): höchstens zwei Wörter, kein Komma. */
export const KURZE: Raetsel[] = RAETSEL.filter((r) => !r.text.includes(',') && r.text.split(/\s+/).length <= 2);

/** Wählt `anzahl` Begriffe aus verschiedenen Kategorien, ohne Rätsel der Partie. */
export function begriffe(los: string, anzahl: number, ausser: readonly string[]): Raetsel[] {
  const st = losStrom(los), wahl: Raetsel[] = [];
  for (const r of st.mische(KURZE.filter((k) => !ausser.includes(k.text)))) {
    if (!wahl.some((w) => w.kategorie === r.kategorie)) wahl.push(r);
    if (wahl.length === anzahl) break;
  }
  return wahl;
}
