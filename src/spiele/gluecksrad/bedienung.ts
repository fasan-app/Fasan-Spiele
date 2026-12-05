// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Glücksrad: Wo bedient der Mensch welche Phase? Eine Tabelle über ALLE Phasen: Kommt in regeln.ts eine Phase dazu,
// meldet der Übersetzer (Record) und der Test (tests/regelwahl.test.ts) den fehlenden Eintrag, bevor ein Mensch festsitzt. MPL-2.0
import type { Phase, Z } from './regeln';

/** rad+tasten: drehen, Buchstaben, Lösen; blatt: Blatt von unten (Sonderfelder, Zusatzrunden); weiter: Knopf im Ergebnisblatt; ende: Partie vorbei */
export type Bedienung = 'rad+tasten' | 'blatt' | 'weiter' | 'ende';
export const BEDIENUNG: Record<Phase, Bedienung> = {
  drehen: 'rad+tasten', buchstabe: 'rad+tasten', vokalfrei: 'rad+tasten', pflicht: 'rad+tasten', extradreh: 'blatt', rundenende: 'weiter', ende: 'ende',
  'risiko-betrag': 'blatt', 'risiko-antwort': 'blatt', 'risiko-verdeckt': 'blatt', 'zusatz-start': 'blatt',
  'bonus-wahl': 'blatt', 'bonus-raten': 'blatt', super: 'blatt',
};
/** Zugarten, die die Oberfläche je Blatt-Phase anbietet (der Test prüft, dass sie mit `regeln.zuege` übereinstimmen). */
export const BLATT_ZUEGE: Partial<Record<Phase, Z['t'][]>> = {
  extradreh: ['extradreh-ja', 'extradreh-nein'], 'risiko-betrag': ['risiko-setzen'], 'risiko-antwort': ['antwort'], 'risiko-verdeckt': ['annehmen', 'ablehnen'], 'zusatz-start': ['zusatzstart'],
  'bonus-wahl': ['bonuswahl'], 'bonus-raten': ['bonusloesen'], super: ['superloesen', 'superzeit'],
};
export const BLATT_PHASEN = (Object.keys(BEDIENUNG) as Phase[]).filter((p) => BEDIENUNG[p] === 'blatt');
