// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Freundesystem (A30, Stufe „Freunde zuerst“): gemeinsame Typen und Grenzen. Reines Modul, ohne Oberfläche, ohne Netz.
// Ereignisarten 7480 (Umschlag) und 7481 (Siegel); 7470–7474 gehören dem Vertrauensmodul (kern/vertrauen/typen.ts ART), 4078 und
// 20078 den Räumen (netz/partie.ts), 30078 dem Konto (konto/konto.ts). 7482–7489 sind für Freunde reserviert und unbenutzt. MPL-2.0
import type { Ereignis } from '../netz/nostr';

export const KIND_UMSCHLAG = 7480;
export const KIND_SIEGEL = 7481;

export type Pub = string; // 64 Hex, Konto-Schlüssel (x-only)

/// Nachrichtenarten im Inneren des Siegels.
export type Art = 'anfrage' | 'annahme' | 'zurueck' | 'ende' | 'nachricht' | 'reaktion' | 'einladung' | 'gesehen';
export const ARTEN: readonly Art[] = ['anfrage', 'annahme', 'zurueck', 'ende', 'nachricht', 'reaktion', 'einladung', 'gesehen'];

/// Unsignierter Inhalt (NIP-17 „rumor“). `an` bindet die Nachricht an den Empfänger, `id` ist eine Zufallskennung (Doppelte erkennen).
export interface Rumpf {
  v: 1;
  typ: Art;
  id: string; // 16 Hex
  an: Pub;
  t: number; // Sekunden, vom Absender angegeben (nur Anzeige und Ablauf; entscheidet nie etwas im Spiel)
  name?: string; // anfrage, annahme
  farbe?: number;
  relays?: string[]; // anfrage, annahme: wo ich zu erreichen bin
  ref?: string; // annahme, zurueck: Kennung der Anfrage
  text?: string; // nachricht
  code?: string; // reaktion
  spiel?: string; // einladung
  raum?: string; // einladung: Einladungscode des Raums (netz/raum.ts)
  gueltig?: number; // einladung: Sekunden, die sie gilt
  zuletzt?: number; // gesehen: 0 = zurückgenommen
}

export type Status = 'freund' | 'ausgehend' | 'eingehend';

export interface Freund {
  pub: Pub;
  name: string;
  farbe: number;
  status: Status;
  relays: string[];
  /// Kennung der offenen Anfrage (ausgehend: meine, eingehend: seine)
  ref: string;
  /// Zähler, in welcher Reihenfolge Einträge entstanden (für die Liste; nie die Uhr)
  nr: number;
  /// ob ich diesem Freund mein „zuletzt gesehen“ zeige (Voreinstellung: nein)
  zeigeMich: boolean;
  /// sein „zuletzt gesehen“ (Sekunden, auf 5 Minuten gerundet), null = teilt es nicht
  zuletzt: number | null;
  ungelesen: number;
  /// wann die Anfrage entstand (Sekunden, Ablauf ausgehender Anfragen)
  seit: number;
}

export interface ChatNachricht {
  id: string;
  von: 'ich' | 'er';
  /// Text (nachricht) oder Reaktionscode (reaktion)
  text: string;
  art: 'text' | 'reaktion';
  t: number;
  /// nur bei empfangenen Nachrichten, nur für die letzten Stück: das vom Absender signierte Siegel (Beweis, siehe meldung.ts)
  siegel?: Ereignis;
}

export interface Einladung {
  id: string;
  von: Pub;
  spiel: string;
  raum: string;
  t: number;
  gueltig: number;
}

/// Feste Schnell-Reaktionen (kein Freitext). Beschriftung: t('freunde.reaktion.<code>'). Neue Codes nur anhängen; unbekannte werden verworfen.
export const REAKTIONEN = ['hallo', 'gut', 'schade', 'nochmal', 'danke', 'gleich'] as const;
export type Reaktion = (typeof REAKTIONEN)[number];

export type MeldeGrund = 'beleidigung' | 'noetigung' | 'belaestigung' | 'spam' | 'sonstiges';
export const MELDE_GRUENDE: readonly MeldeGrund[] = ['beleidigung', 'noetigung', 'belaestigung', 'spam', 'sonstiges'];

/// Beweis: ein vom Gemeldeten selbst signiertes Siegel plus der Paarschlüssel, mit dem sein Inhalt lesbar wird (meldung.ts).
export interface Beweis { v: 1; siegel: Ereignis; konv: string; klar: string }

export interface Meldeobjekt {
  id: string;
  ziel: Pub;
  zielName: string;
  zeit: number;
  grund: MeldeGrund;
  beweise: Beweis[];
  /// lokal = nur hier gespeichert; nichts wurde gesendet
  status: 'lokal';
}

export interface Daten {
  v: 1;
  freunde: Record<Pub, Freund>;
  blockiert: Record<Pub, { zeit: number; name: string }>;
  /// abgelehnte Anfragen: Absender → Zeit; Wiederholungen werden eine Weile still verworfen
  abgelehnt: Record<Pub, number>;
  meldungen: Meldeobjekt[];
  einladungen: Einladung[];
  chats: Record<Pub, ChatNachricht[]>;
  /// schon verarbeitete Umschläge (Ereignis-Kennungen), begrenzt
  gesehen: string[];
  /// Nachrichten freundlich gesinnter Absender, die vor der Annahme ankamen (Reihenfolge der Relays ist nicht garantiert)
  wartend: { von: Pub; rumpf: Rumpf; siegel: Ereignis; eingang: number }[];
  /// bis hierher (Sekunden) ist alles geholt
  sync: number;
  zaehler: number;
  /// Zeitpunkte gesendeter Anfragen und Einladungen (Rate-Limit, auch nach Neuladen)
  sendeLog: { anfragen: number[]; einladungen: number[] };
  /// eigenes „zuletzt gesehen“ wurde zuletzt gesendet (Sekunden)
  gesehenGesendet: number;
  /// Umschläge, die noch nicht angenommen wurden (kein Relay erreichbar): werden wieder versucht
  warteschlange: { umschlag: Ereignis; relays: string[]; zeit: number }[];
  /// Konto, zu dem diese Daten gehören (bei anderem Konto beginnt alles leer)
  konto: string;
}

export const leereDaten = (): Daten => ({
  v: 1, freunde: {}, blockiert: {}, abgelehnt: {}, meldungen: [], einladungen: [], chats: {}, gesehen: [], wartend: [], sync: 0, zaehler: 0,
  sendeLog: { anfragen: [], einladungen: [] }, gesehenGesendet: 0, warteschlange: [], konto: '',
});

/// Grenzen (Stellschrauben, begründet in docs/recherche/freunde.md)
export const GRENZEN = {
  textMax: 500,
  nameMax: 40,
  nachrichtenJeChat: 200,
  siegelAufbewahren: 40,
  chatProMinute: 12, // senden, je Freund
  eingangProMinute: 30, // empfangen, je Absender; mehr wird still verworfen
  anfragenProTag: 5,
  einladungenProStunde: 10,
  offeneAnfragenMax: 20, // eingehend
  ausgehendMax: 20,
  einladungenMax: 20,
  einladungGueltig: 24 * 3600,
  anfrageAblauf: 14 * 24 * 3600, // ausgehend ohne Antwort
  ablehnungSperre: 30 * 24 * 3600,
  gesehenMax: 3000,
  wartendMax: 40,
  wartendFrist: 600,
  relaysMax: 3,
  meldungenMax: 100,
  beweiseJeMeldung: 5,
  zuletztRundung: 300,
  gesehenTakt: 600,
  warteschlangeMax: 100,
  warteschlangeFrist: 3 * 24 * 3600,
  umschlagMax: 20000, // Zeichen eines Umschlags, größere werden ungelesen verworfen
} as const;

export const SEKUNDE_TAG = 24 * 3600;
