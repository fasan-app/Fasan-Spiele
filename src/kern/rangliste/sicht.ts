// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Ranglisten aus Sicht eines Betrachters (reines Modul). Drei Blicke auf dieselben Zeugnisse:
//  - „Freunde“ (persönlich): nur Personen, denen der Betrachter nach kern/vertrauen.ts traut (Partie-Netz mit zwei Schritten);
//    jede Partie zählt mit dem Vertrauen in den Gegner. Zehntausend Fremdkonten ohne echte Verbindung zählen so null.
//  - „Mein Netz“: alle Ergebnisse, die dieses Gerät kennt (eigene, empfangene, öffentlich geteilte), ohne Vertrauensgewicht.
//    Das ist KEINE globale Rangliste (es gibt keinen Dienst, der sie führt) und nicht gegen Massenkonten geschützt, nur durch
//    Ratenlimit und Wiederholungsabschlag (kern/rangliste/rating.ts).
//  - „Ich“: meine Zeile mit Platz in „Mein Netz“.
// Wer mit wem gespielt hat, bleibt auf den Geräten: die Berechnung braucht nur Zeugnisse, die das Gerät ohnehin kennt. MPL-2.0
import { berechne, leereDaten, STANDARD, type Daten } from '../vertrauen';
import { bewerte, type RatingParameter, type Tabelle, type Zeile } from './rating';
import { alsPartien, type Zeugnis } from './zeugnis';

export interface Ranglisten {
  spiel: string; klasse: string;
  freunde: Tabelle;
  netz: Tabelle;
  ich: { zeile: Zeile | null; platz: number | null; von: number };
}

/// Vertrauensfunktion des Betrachters aus allen Zeugnissen (alle Spiele und Klassen, auch „frei“ als echte Partie).
export function vertrauensSicht(ich: string, zeugnisse: readonly Zeugnis[], jetzt: number, mehr: Partial<Daten> = {}): (k: string) => number {
  const daten: Daten = { ...leereDaten(), ...mehr, partien: [...(mehr.partien ?? []), ...alsPartien(zeugnisse)] };
  const e = berechne(ich, daten, jetzt);
  return (k) => {
    if (k === ich) return 1;
    const v = e.einstufung(k).vertrauen;
    return v >= STANDARD.neuSchwelle ? Math.min(1, v) : 0;
  };
}

export function ranglisten(ich: string, zeugnisse: readonly Zeugnis[], spiel: string, klasse: string, jetzt: number,
  vertrauen: (k: string) => number = vertrauensSicht(ich, zeugnisse, jetzt), eigene: Partial<RatingParameter> = {}): Ranglisten {
  const netz = bewerte(zeugnisse, spiel, klasse, jetzt, undefined, eigene);
  const pers = bewerte(zeugnisse, spiel, klasse, jetzt, (_fuer, gegen) => vertrauen(gegen), eigene);
  const freunde: Tabelle = { ...pers, zeilen: pers.zeilen.filter((z) => vertrauen(z.schluessel) > 0) };
  const belegte = netz.zeilen.filter((z) => z.belegt);
  const mein = netz.zeilen.find((z) => z.schluessel === ich) ?? null;
  const platz = mein?.belegt ? belegte.findIndex((z) => z.schluessel === ich) + 1 : null;
  return { spiel, klasse, freunde, netz, ich: { zeile: mein, platz, von: belegte.length } };
}
