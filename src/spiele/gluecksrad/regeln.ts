// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Glücksrad nach dem Fernsehformat: Rad mit Beträgen, Bankrott, Aussetzen und Extradreh (2016: „Joker“); Konsonanten
// raten, Vokale kaufen, Rätsel lösen. Was belegt ist und was eigene Festlegung bleibt: docs/recherche/gluecksrad-original.md. Reine Regeln nach dem Vertrag in kern/regeln.ts: Das Feld, auf dem das Rad stehen bleibt, ist Teil des Zuges
// und kommt aus dem Zufallsstrom der Partie (nie aus Sensoren). So lässt sich jede Partie aus ihren Zügen nachrechnen. MPL-2.0
import type { Regeln, Ende } from '../../kern/regeln';
import type { Raetsel } from './raetsel';
import { bereinige, klasse as klasseVon, FREI, type Regelsatz, type Varianten } from '../../kern/varianten';
import {
  ERNSTL, PREISE, FRAGEN, AUSGAENGE, BONUS_GEWINN, SUPER_JACKPOT, RISIKO_GEWINN, SUPER_BEGRIFFE, LOS, KEIN_LOS, losAus, losStrom, begriffe, type Ausgang,
} from './zusatz';

export const KONSONANTEN = 'BCDFGHJKLMNPQRSTVWXYZ'.split('');
export const VOKALE = 'AEIOUÄÖÜ'.split('');
/** Vokalpreis 300 wie in der Sat.1-Sendung von 1991 (belegt für eine Folge, S91 in docs/recherche/gluecksrad-original.md; 2016, 2023 und 2026
 *  nennt keine Quelle einen Preis). Eine Prämie fürs Lösen gibt es nicht (Regelversion 3): Keine Quelle nennt eine, der Löser bekommt sein Rundengeld. */
export const VOKAL_PREIS = 300;
/** Beträge je Runde nach Fassung (Regelsatzfeld „betraege“); der Höchstbetrag steigt je Runde, ab Runde 4 gilt die letzte Zeile.
 *  „2016“ (RTLplus): Höchstwerte 500, 1.000, 1.500 belegt (WL), die Zwischenwerte sind eigene Festlegung.
 *  „1991“ (Sat.1): Runde 1 bis 1.000, Runde 3 bis 5.000 belegt (S91, eine Folge). Eigene Festlegung: Runde 2 bis 2.500 und alle Zwischenwerte. */
export const WERTE = {
  '2016': [
    [50, 100, 150, 200, 250, 300, 350, 400, 450, 500],
    [100, 150, 200, 250, 300, 400, 500, 600, 750, 1000],
    [150, 200, 300, 400, 500, 600, 750, 900, 1250, 1500],
  ],
  '1991': [
    [100, 150, 200, 250, 300, 400, 500, 600, 750, 1000],
    [150, 200, 300, 400, 500, 600, 750, 1000, 1500, 2500],
    [250, 300, 400, 500, 750, 1000, 1250, 1500, 2500, 5000],
  ],
} as const;
const werteVon = (satz?: Regelsatz) => WERTE[satz?.betraege === '1991' ? '1991' : '2016'];
/** Höchster Betrag auf dem Rad dieser Runde (für Computer und Anzeige). */
export const hoechster = (runde: number, satz?: Regelsatz) => { const w = werteVon(satz); return w[Math.min(runde, w.length - 1)]![9]!; };
// 24 Felder: 18 Beträge, 3 × Bankrott, 2 × Aussetzen, 1 × Extradreh – verteilt, damit die Sonderfelder nie nebeneinander liegen.
// Eigene Festlegung: Zahl und Verteilung der Felder sind für keine Fernsehfassung belegt (belegt: Bankrott kommt mehrmals vor, 1991 zweimal).
const MUSTER = ['3', '7', 'B', '1', '5', 'A', '9', '2', '6', 'B', '0', '8', 'J', '4', '1', '7', 'B', '3', 'A', '5', '8', '2', '6', '4'];
export const FELDER = MUSTER.length;
/** Spieleinstellungen: Rundenzahl, Extradreh und die Sonderfelder und Zusatzrunden aus dem Fernsehen (A28). Die neuen Felder stehen
 *  standardmäßig auf „aus“, außer der Bonusrunde (gehört im Fernsehen zu jeder Sendung, daher Standard und in allen Vorlagen). Gewertet wird nur, was genau einer Vorlage entspricht
 *  (kern/varianten.ts); die Vorlagen kennen die neuen Felder nicht, jede Mischung damit ist „frei“. Joker „aus“: Das Feld zeigt dann
 *  den mittleren Betrag der Runde (eigene Festlegung, nicht aus dem Fernsehen). Einzelheiten und Lücken: zusatz.ts.
 *  - joker: „an“ = Extradreh-Jeton wie im Fernsehen (Sat.1; 2016 „Joker“ genannt): Wer ihn hat, entscheidet bei jedem Spielerwechsel, ob er
 *    ihn einsetzt. Mehrere möglich, gilt bis Rundenende. „aus“ = das Feld fehlt.
 *  - zeitsignal: „an“ = nach einer Zeit (Länge unbelegt, eigene Festlegung in zusatz.ts) ertönt das Signal, der Moderator dreht ein letztes Mal,
 *    jeder nennt dann nur noch einen Buchstaben und muss lösen.
 *  - vokalfeld: Rad-Feld, das einen Vokal gratis erlaubt.
 *  - ueberraschung: Rad-Feld mit Preis, der nicht mehr verloren geht.
 *  - risiko: Rad-Feld; „frage“ = Betrag setzen und Zweierfrage, „verdeckt“ = verdecktes Feld annehmen oder ablehnen.
 *  - bonus: Bonusrunde des Tagessiegers nach dem letzten Rätsel (ERNSTL plus zwei Konsonanten und ein Vokal, 15 s).
 *  - superspiel: Superspiel aller (fünf Begriffe, ERNSTL, 90 s) nach dem letzten Rätsel, vor der Bonusrunde (Reihenfolge wie Sat.1 1991, S91).
 *  - betraege: Beträge auf dem Rad wie 2016 (RTLplus) oder 1991 (Sat.1), siehe WERTE. */
export const VARIANTEN: Varianten = {
  felder: {
    runden: { werte: [1, 2, 3, 4, 5], standard: 3 }, joker: { werte: ['an', 'aus'], standard: 'an' },
    vokalfeld: { werte: ['aus', 'an'], standard: 'aus' }, ueberraschung: { werte: ['aus', 'an'], standard: 'aus' },
    risiko: { werte: ['aus', 'frage', 'verdeckt'], standard: 'aus' },
    bonus: { werte: ['aus', 'an'], standard: 'an' }, superspiel: { werte: ['aus', 'an'], standard: 'aus' },
    zeitsignal: { werte: ['aus', 'an'], standard: 'aus' },
    betraege: { werte: ['2016', '1991'], standard: '2016' },
  },
  // Die Bonusrunde gehört im Fernsehen zu jeder Sendung (Sat.1 „Bonusrunde“, 2016 „Finale“), daher in jeder Vorlage. Die Namen sind neu,
  // weil sich die Regeln geändert haben (Extradreh als Jeton, Vokale kosten immer, Bonusrunde): alte Bilanzen bleiben unter den alten Namen liegen.
  // „Sat.1 1991“: so nah an der Sendung von 1991 wie belegt (S91, W): drei Kandidaten, drei Runden mit Extradreh, dann Superspiel aller,
  // dann Bonusrunde des Tagessiegers; Vokal 300; Beträge bis 1.000 (Runde 1) und 5.000 (Runde 3). Nicht drin, weil für 1991 nicht belegt
  // oder anders als im Fernsehen: Zeitsignal (Jahr unbelegt), Sonderpreis (1991 nur in Runde 2, unser Feld gilt in jeder Runde), Risiko und
  // Vokal-Feld (erst ab etwa 1994). Eigene Festlegung bleiben: Feldzahl und Verteilung, Zwischenbeträge, Jackpot und Bonusgewinn als Geld
  // (1991: Gold und Sachpreise), wer im Superspiel beginnt.
  vorlagen: {
    fernsehen: { runden: 3, joker: 'an', bonus: 'an' }, fernsehkurz: { runden: 1, joker: 'an', bonus: 'an' }, fernsehlang: { runden: 5, joker: 'an', bonus: 'an' },
    sat1991: { runden: 3, joker: 'an', bonus: 'an', superspiel: 'an', betraege: '1991' },
  },
};
export type Feld = { t: 'geld'; betrag: number } | { t: 'bankrott' } | { t: 'aussetzen' } | { t: 'joker' } | { t: 'vokal' } | { t: 'ueberraschung' } | { t: 'risiko' };
/** Plätze der neuen Sonderfelder auf dem Rad: Sie ersetzen je einen Betrag, dessen Nachbarn keine Sonderfelder sind (eigene Festlegung). */
const PLATZ = { vokal: 21, ueberraschung: 14, risiko: 7 } as const;
export function rad(runde: number, satz?: Regelsatz): Feld[] {
  const ww = werteVon(satz), w = ww[Math.min(runde, ww.length - 1)]!;
  return MUSTER.map((m0, i): Feld => {
    if (satz?.vokalfeld === 'an' && i === PLATZ.vokal) return { t: 'vokal' };
    if (satz?.ueberraschung === 'an' && i === PLATZ.ueberraschung) return { t: 'ueberraschung' };
    if (satz && satz.risiko !== undefined && satz.risiko !== 'aus' && i === PLATZ.risiko) return { t: 'risiko' };
    const m = m0 === 'J' && satz?.joker === 'aus' ? '5' : m0;
    return (m === 'B' ? { t: 'bankrott' } : m === 'A' ? { t: 'aussetzen' } : m === 'J' ? { t: 'joker' } : { t: 'geld', betrag: w[Number(m)]! });
  });
}

/** Großschrift wie auf der Tafel (ß → SS). */
export const gross = (t: string) => t.toLocaleUpperCase('de-DE');
export const istBuchstabe = (c: string) => /^[A-ZÄÖÜ]$/.test(c);
export const buchstabenIn = (text: string) => new Set([...gross(text)].filter(istBuchstabe));
/** Zum Vergleich einer Lösung: Großschrift, Umlaute ausgeschrieben, nur Buchstaben. */
export const vergleichbar = (t: string) => gross(t).replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/[^A-Z]/g, '');

export type Ereignis =
  | { art: 'start' } | { art: 'geld'; betrag: number } | { art: 'bankrott' } | { art: 'aussetzen' } | { art: 'joker' }
  | { art: 'extradreh'; grund: Wechsel } | { art: 'extradreh-nein'; grund: Wechsel }
  | { art: 'zeitsignal'; betrag: number }
  | { art: 'treffer'; b: string; anzahl: number; gewinn: number } | { art: 'fehlt'; b: string }
  | { art: 'vokal'; b: string; anzahl: number; kosten: number }
  | { art: 'geloest'; gewinn: number; aufgedeckt: boolean } | { art: 'falsch'; text: string } | { art: 'neue-runde' }
  // Sonderfelder (A28)
  | { art: 'vokalfeld'; frei: boolean }
  | { art: 'ueberraschung'; preis: number; wert: number }
  | { art: 'risiko-feld' } | { art: 'risiko-leer' } | { art: 'risiko-frage'; betrag: number } | { art: 'risiko-antwort'; richtig: boolean; betrag: number }
  | { art: 'risiko-verdeckt' } | { art: 'risiko-abgelehnt' } | { art: 'risiko-aufgedeckt'; was: Ausgang; delta: number }
  // Zusatzrunden (A28)
  | { art: 'zusatz-start'; was: 'bonus' | 'super' } | { art: 'bonus-gewaehlt' } | { art: 'bonus-ergebnis'; gewinn: number; text: string }
  | { art: 'super-richtig'; geloest: number } | { art: 'super-falsch'; text: string } | { art: 'super-zeit'; slot: number }
  | { art: 'super-ende'; gewonnen: boolean; jeder: number };
/** Wodurch der Spielerwechsel droht, den ein Extradreh verhindern kann (alle Gründe des Fernsehens: falscher Konsonant, falscher Vokal,
 *  falsche Lösung, Aussetzen, Bankrott; dazu die eigenen Sonderfelder Risiko). */
export type Wechsel = 'konsonant' | 'vokal' | 'loesung' | 'aussetzen' | 'bankrott' | 'risiko';
export interface Stand { runde: number; gesamt: number; /** Extradreh-Jetons (Name im Code: joker) */ joker: number; /** Nummern der gewonnenen Überraschungspreise (PREISE) */ preise: number[] }
/** Bonusrunde oder Superspiel: eigene Rätsel, aufgedeckte Buchstaben, Stand. */
export interface Zusatz { art: 'bonus' | 'super'; raetsel: Raetsel[]; nr: number; gerufen: string[]; slot: number; geloest: number }
export type Phase =
  | 'drehen' | 'buchstabe' | 'rundenende' | 'ende'
  | 'extradreh' | 'pflicht' | 'vokalfrei' | 'risiko-betrag' | 'risiko-antwort' | 'risiko-verdeckt'
  | 'zusatz-start' | 'bonus-wahl' | 'bonus-raten' | 'super';
export interface S {
  n: number; raetsel: Raetsel[]; regelsatz: Regelsatz; nr: number; aktiv: number; beginner: number;
  phase: Phase;
  betrag: number; gerufen: string[]; spieler: Stand[];
  /** Entscheidung über einen Extradreh (Phase „extradreh“): was den Wechsel ausgelöst hat; sonst null */
  wechsel: Wechsel | null;
  /** Zeitsignal: 0 = noch nicht ertönt, sonst der Betrag des letzten Drehs des Moderators (gilt für jeden Konsonanten danach) */
  signal: number;
  /** Risiko mit Frage: Nummer der Frage (FRAGEN) und gesetzter Betrag; bereits gestellte Fragen */
  frage: { nr: number; betrag: number } | null; gefragt: number[];
  /** Zusatzrunden dieser Partie in Reihenfolge, nächster Schritt, laufende oder zuletzt gespielte Zusatzrunde */
  folge: ('bonus' | 'super')[]; schritt: number; zus: Zusatz | null;
  /** was zuletzt geschah und wer es tat (für Anzeige und Ton) */
  letzte: Ereignis; wer: number;
  /** wer das letzte Rätsel gelöst hat (-1: noch keiner); entscheidet Gleichstand beim Tagessieger, auch nach dem Superspiel */
  loeser: number;
}
export type Z =
  | { t: 'drehen'; feld: number } | { t: 'extradreh-ja' } | { t: 'extradreh-nein' } | { t: 'zeitsignal'; los: string } | { t: 'konsonant'; b: string } | { t: 'vokal'; b: string } | { t: 'loesen'; text: string } | { t: 'weiter' }
  | { t: 'risiko-setzen'; betrag: number; los: string } | { t: 'antwort'; wahl: 0 | 1 }
  | { t: 'annehmen'; los: string } | { t: 'ablehnen' }
  | { t: 'zusatzstart'; los: string }
  | { t: 'bonuswahl'; k: string[]; v: string } | { t: 'bonusloesen'; text: string }
  | { t: 'superloesen'; text: string } | { t: 'superzeit' };

/** Wertungsklasse der Partie: Vorlage, wenn Regelsatz und Rätselzahl genau passen, sonst frei (nie gewertet). */
export const wertungsKlasse = (s: S) => (s.raetsel.length === s.regelsatz.runden ? klasseVon(VARIANTEN, s.regelsatz) : FREI);
const loesung = (s: S) => s.raetsel[s.nr]!.text;
/** Buchstaben des Rätsels, die noch verdeckt sind */
export const offen = (s: S) => [...buchstabenIn(loesung(s))].filter((b) => !s.gerufen.includes(b));
export const konsonantenOffen = (s: S) => offen(s).filter((b) => KONSONANTEN.includes(b));
export const vokaleOffen = (s: S) => offen(s).filter((b) => VOKALE.includes(b));
/** Vokale kosten immer (de.wikipedia: Nach dem Signal „alle Konsonanten aufgedeckt“ darf man nur noch Vokale kaufen oder lösen). Wer kein Geld hat,
 *  kann nur lösen. Der Preis selbst ist eigene Festlegung (VOKAL_PREIS). */
export const vokalPreis = (_s: S) => VOKAL_PREIS;
/** Anteil der aufgedeckten Buchstabenfelder (für Computer und Anzeige) */
export function sichtbarAnteil(s: S): number {
  const alle = [...gross(loesung(s))].filter(istBuchstabe);
  return alle.length ? alle.filter((b) => s.gerufen.includes(b)).length / alle.length : 1;
}
const anzahlIn = (s: S, b: string) => [...gross(loesung(s))].filter((c) => c === b).length;

/** Der Nächste ist dran. Nach dem Zeitsignal gilt für jeden der Betrag des letzten Drehs; gibt es keinen Konsonanten mehr zu nennen, bleibt nur das Lösen. */
function naechster(s: S) {
  s.aktiv = (s.aktiv + 1) % s.n; s.frage = null; s.wechsel = null;
  s.betrag = s.signal;
  s.phase = !s.signal ? 'drehen' : KONSONANTEN.every((b) => s.gerufen.includes(b)) ? 'pflicht' : 'buchstabe';
}
/** Spielerwechsel: Wer einen Extradreh hat, entscheidet erst, ob er ihn einsetzt (Phase „extradreh“). Nach dem Zeitsignal gilt der Jeton nicht
 *  (eigene Festlegung: im Fernsehen unbelegt). */
function wechsel(s: S, grund: Wechsel) {
  if (s.regelsatz.joker === 'an' && s.spieler[s.aktiv]!.joker > 0 && !s.signal) { s.phase = 'extradreh'; s.wechsel = grund; s.betrag = 0; s.frage = null; }
  else naechster(s);
}
/** Nach einem Buchstaben ohne Wechsel: weiter mit Drehen, nach dem Zeitsignal mit dem Pflicht-Lösungsversuch. */
function nachBuchstabe(s: S) { s.phase = s.signal ? 'pflicht' : 'drehen'; s.betrag = s.signal; }
/** Nach dem letzten Rätsel und nach jeder Zusatzrunde: nächste Zusatzrunde der Folge oder Ende. */
function zusatzWeiter(s: S) {
  s.betrag = 0; s.frage = null;
  if (s.schritt >= s.folge.length) { s.phase = 'ende'; return; }
  s.phase = 'zusatz-start';
  s.aktiv = s.folge[s.schritt] === 'bonus' ? tagessieger(s) : 0;
}
/** Tagessieger: das meiste Geld auf dem Konto. Gleichstand: wer zuletzt gelöst hat, sonst der Kleinste (eigene Festlegung). */
export function tagessieger(s: S): number {
  const max = Math.max(...s.spieler.map((p) => p.gesamt)), gleich = s.spieler.flatMap((p, i) => (p.gesamt === max ? [i] : []));
  return gleich.includes(s.loeser) ? s.loeser : gleich[0]!;
}
function rundeFertig(s: S, g: number, aufgedeckt: boolean) {
  const gewinn = s.spieler[g]!.runde; // ohne Prämie (keine Quelle nennt eine)
  s.spieler[g]!.gesamt += gewinn;
  for (const p of s.spieler) { p.runde = 0; p.joker = 0; } // Extradreh gilt nur bis zum Rundenende (de.wikipedia; im Brettspiel dürfen Jetons bleiben)
  s.signal = 0; s.wechsel = null;
  s.gerufen = [...new Set([...s.gerufen, ...buchstabenIn(loesung(s))])];
  // Mit Zusatzrunden folgt nach dem letzten Rätsel noch „weiter“ (die Anzeige zeigt das Ergebnis), dann die Zusatzrunde.
  s.phase = s.nr + 1 < s.raetsel.length || s.folge.length ? 'rundenende' : 'ende';
  s.letzte = { art: 'geloest', gewinn, aufgedeckt }; s.wer = g; s.loeser = g; s.betrag = 0; s.frage = null;
}

/** Was gerade auf der Ratewand steht: das Rätsel der Runde oder das der Bonusrunde bzw. des Superspiels, samt aufgedeckter Buchstaben. */
export function wand(s: S): { raetsel: Raetsel; gerufen: string[] } {
  if ((s.phase === 'bonus-wahl' || s.phase === 'bonus-raten' || s.phase === 'super') && s.zus) {
    const r = s.zus.raetsel[Math.min(s.zus.nr, s.zus.raetsel.length - 1)];
    if (r) return { raetsel: r, gerufen: s.zus.gerufen };
  }
  return { raetsel: s.raetsel[s.nr]!, gerufen: s.gerufen };
}
const zusatzRaetsel = (s: S) => s.zus!.raetsel[s.zus!.nr]!;
const istLos = (x: unknown): x is string => typeof x === 'string' && LOS.test(x);
const istText = (x: unknown): x is string => typeof x === 'string' && x.length <= 200;
const gleicheLoesung = (text: string, r: Raetsel) => vergleichbar(text) === vergleichbar(r.text) && vergleichbar(text).length > 0;
/** Wahl für Bonusrunde: zwei verschiedene Konsonanten und ein Vokal, die nicht schon zu ERNSTL gehören. */
const bonusWahlGueltig = (k: unknown, v: unknown) =>
  Array.isArray(k) && k.length === 2 && typeof k[0] === 'string' && typeof k[1] === 'string' && k[0] !== k[1]
  && k.every((b: string) => KONSONANTEN.includes(b) && !ERNSTL.includes(b)) && typeof v === 'string' && VOKALE.includes(v) && !ERNSTL.includes(v);

export const regeln: Regeln<S, Z> = {
  // Version 2 (05.12.): Extradreh als Jeton mit Entscheidung (statt Automatik), Vokale kosten immer, Zeitsignal, neue Zugarten und Phasen.
  // Version 3 (06.12.): Vokal 300 statt 250, keine Rundenprämie, Superspiel vor der Bonusrunde, Feld „betraege“ (Vorlage Sat.1 1991).
  // Ketten und Partiekopf älterer Versionen passen nicht mehr (Zugkette lehnt sie sauber ab, nie halb nachgerechnet).
  id: 'gluecksrad', version: 3,
  start(spieler, optionen) {
    const satz = bereinige(VARIANTEN, optionen?.regelsatz);
    const raetsel = ((optionen?.raetsel as Raetsel[] | undefined) ?? []).slice(0, Number(satz.runden));
    if (!raetsel.length) throw new Error('Glücksrad braucht mindestens ein Rätsel');
    const n = Math.max(1, Math.min(3, spieler)), beginner = Math.max(0, Math.min(n - 1, Number(optionen?.beginner ?? 0)));
    // Reihenfolge wie Sat.1 1991 (S91): erst das Superspiel aller, dann die Bonusrunde des Tagessiegers.
    const folge: S['folge'] = [...(satz.superspiel === 'an' ? ['super' as const] : []), ...(satz.bonus === 'an' ? ['bonus' as const] : [])];
    return {
      n, raetsel, regelsatz: satz, nr: 0, aktiv: beginner, beginner, phase: 'drehen', betrag: 0, gerufen: [],
      spieler: Array.from({ length: n }, () => ({ runde: 0, gesamt: 0, joker: 0, preise: [] })), wechsel: null, signal: 0,
      frage: null, gefragt: [], folge, schritt: 0, zus: null, letzte: { art: 'start' }, wer: beginner, loeser: -1,
    };
  },
  amZug: (s) => s.aktiv,
  erlaubt(s, z) {
    switch (z.t) {
      case 'weiter': return s.phase === 'rundenende';
      case 'drehen': return s.phase === 'drehen' && Number.isInteger(z.feld) && z.feld >= 0 && z.feld < FELDER && konsonantenOffen(s).length > 0;
      case 'extradreh-ja': case 'extradreh-nein': return s.phase === 'extradreh';
      case 'zeitsignal': return s.regelsatz.zeitsignal === 'an' && s.signal === 0 && s.phase === 'drehen' && konsonantenOffen(s).length > 0 && istLos(z.los);
      case 'konsonant': return s.phase === 'buchstabe' && KONSONANTEN.includes(z.b) && !s.gerufen.includes(z.b);
      case 'vokal': return (s.phase === 'vokalfrei' || ((s.phase === 'drehen' || (s.phase === 'buchstabe' && s.signal > 0)) && s.spieler[s.aktiv]!.runde >= vokalPreis(s))) && VOKALE.includes(z.b) && !s.gerufen.includes(z.b);
      case 'loesen': return (s.phase === 'drehen' || s.phase === 'buchstabe' || s.phase === 'vokalfrei' || s.phase === 'pflicht') && typeof z.text === 'string' && z.text.length <= 200;
      case 'risiko-setzen': return s.phase === 'risiko-betrag' && Number.isInteger(z.betrag) && z.betrag >= 1 && z.betrag <= s.spieler[s.aktiv]!.runde && istLos(z.los);
      case 'antwort': return s.phase === 'risiko-antwort' && s.frage !== null && (z.wahl === 0 || z.wahl === 1);
      case 'annehmen': return s.phase === 'risiko-verdeckt' && istLos(z.los);
      case 'ablehnen': return s.phase === 'risiko-verdeckt';
      case 'zusatzstart': return s.phase === 'zusatz-start' && istLos(z.los);
      case 'bonuswahl': return s.phase === 'bonus-wahl' && bonusWahlGueltig(z.k, z.v);
      case 'bonusloesen': return s.phase === 'bonus-raten' && istText(z.text);
      case 'superloesen': return s.phase === 'super' && istText(z.text);
      case 'superzeit': return s.phase === 'super';
      default: return false;
    }
  },
  ziehe(alt, z) {
    if (!this.erlaubt(alt, z)) throw new Error(`Zug nicht erlaubt: ${JSON.stringify(z)}`);
    const s: S = JSON.parse(JSON.stringify(alt)) as S, ich = s.spieler[s.aktiv]!;
    s.wer = s.aktiv;
    switch (z.t) {
      case 'weiter':
        if (s.nr + 1 >= s.raetsel.length) { // letztes Rätsel gelöst, es folgen Zusatzrunden
          zusatzWeiter(s); s.letzte = { art: 'zusatz-start', was: s.folge[s.schritt]! }; s.wer = s.aktiv;
          break;
        }
        s.nr++; s.gerufen = []; s.beginner = (s.beginner + 1) % s.n; s.aktiv = s.beginner; s.wer = s.aktiv; s.phase = 'drehen'; s.betrag = 0;
        s.letzte = { art: 'neue-runde' };
        break;
      case 'drehen': {
        const f = rad(s.nr, s.regelsatz)[z.feld]!;
        if (f.t === 'geld') { s.phase = 'buchstabe'; s.betrag = f.betrag; s.letzte = { art: 'geld', betrag: f.betrag }; }
        else if (f.t === 'joker') { ich.joker++; s.letzte = { art: 'joker' }; }
        else if (f.t === 'vokal') { // Vokal gratis; gibt es keinen mehr, dreht der Spieler einfach weiter
          const frei = vokaleOffen(s).length > 0;
          if (frei) s.phase = 'vokalfrei';
          s.letzte = { art: 'vokalfeld', frei };
        }
        else if (f.t === 'ueberraschung') { // Preis geht nie verloren: zählt sofort aufs Konto; danach dreht der Spieler weiter (eigene Festlegung)
          const preis = s.spieler.reduce((a, p) => a + p.preise.length, 0) % PREISE.length, wert = PREISE[preis]!.wert;
          ich.preise.push(preis); ich.gesamt += wert; s.letzte = { art: 'ueberraschung', preis, wert };
        }
        else if (f.t === 'risiko') {
          if (s.regelsatz.risiko === 'verdeckt') { s.phase = 'risiko-verdeckt'; s.letzte = { art: 'risiko-verdeckt' }; }
          else if (ich.runde > 0) { s.phase = 'risiko-betrag'; s.letzte = { art: 'risiko-feld' }; }
          else s.letzte = { art: 'risiko-leer' }; // nichts zu setzen: das Feld bleibt ohne Wirkung (eigene Festlegung)
        }
        else { // Aussetzen: nichts nennen, nichts lösen, der Zug geht sofort weiter. Bankrott: Rundengeld weg, auch mit Extradreh.
          if (f.t === 'bankrott') ich.runde = 0;
          s.letzte = { art: f.t }; wechsel(s, f.t);
        }
        break;
      }
      case 'extradreh-ja': { // Jeton einsetzen: kein Wechsel, der Spieler dreht noch einmal (Rundengeld nach Bankrott bleibt verloren)
        ich.joker--; s.letzte = { art: 'extradreh', grund: s.wechsel! }; s.wechsel = null; s.phase = 'drehen'; s.betrag = 0;
        break;
      }
      case 'extradreh-nein': s.letzte = { art: 'extradreh-nein', grund: s.wechsel! }; naechster(s); break;
      case 'zeitsignal': { // der Moderator dreht ein letztes Mal: nur Geldfelder (eigene Festlegung), aus dem Los
        const betraege = rad(s.nr, s.regelsatz).flatMap((f) => (f.t === 'geld' ? [f.betrag] : []));
        s.signal = betraege[losStrom(z.los).zahl(betraege.length)]!; s.betrag = s.signal; s.phase = 'buchstabe'; s.letzte = { art: 'zeitsignal', betrag: s.signal };
        break;
      }
      case 'konsonant': {
        s.gerufen.push(z.b);
        const anzahl = anzahlIn(s, z.b);
        if (anzahl) {
          const gewinn = anzahl * s.betrag; ich.runde += gewinn; nachBuchstabe(s);
          s.letzte = { art: 'treffer', b: z.b, anzahl, gewinn };
          if (!offen(s).length) rundeFertig(s, s.aktiv, true);
        } else if (s.signal) { s.letzte = { art: 'fehlt', b: z.b }; nachBuchstabe(s); } // nach dem Zeitsignal folgt trotzdem der Lösungsversuch
        else { s.letzte = { art: 'fehlt', b: z.b }; wechsel(s, 'konsonant'); }
        break;
      }
      case 'vokal': {
        const kosten = s.phase === 'vokalfrei' ? 0 : vokalPreis(s); ich.runde -= kosten; s.gerufen.push(z.b); nachBuchstabe(s);
        const anzahl = anzahlIn(s, z.b);
        s.letzte = { art: 'vokal', b: z.b, anzahl, kosten };
        if (!anzahl) { if (!s.signal) wechsel(s, 'vokal'); }
        else if (!offen(s).length) rundeFertig(s, s.aktiv, true);
        break;
      }
      case 'loesen':
        if (gleicheLoesung(z.text, s.raetsel[s.nr]!)) rundeFertig(s, s.aktiv, false);
        else { s.letzte = { art: 'falsch', text: z.text.trim().slice(0, 80) }; wechsel(s, 'loesung'); }
        break;
      case 'risiko-setzen': { // Frage aus dem Los; schon gestellte Fragen kommen erst wieder, wenn alle durch sind
        let frei = FRAGEN.map((_, i) => i).filter((i) => !s.gefragt.includes(i));
        if (!frei.length) { s.gefragt = []; frei = FRAGEN.map((_, i) => i); }
        const nr = frei[losStrom(z.los).zahl(frei.length)]!;
        s.gefragt.push(nr); s.frage = { nr, betrag: z.betrag }; s.phase = 'risiko-antwort'; s.letzte = { art: 'risiko-frage', betrag: z.betrag };
        break;
      }
      case 'antwort': { // richtig: Betrag gutgeschrieben, dreht weiter; falsch: Betrag abgezogen, der Nächste ist dran (Folge: eigene Festlegung)
        const { nr, betrag } = s.frage!, richtig = z.wahl === FRAGEN[nr]!.richtig;
        ich.runde += richtig ? betrag : -betrag; s.letzte = { art: 'risiko-antwort', richtig, betrag };
        if (richtig) { s.phase = 'drehen'; s.frage = null; } else wechsel(s, 'risiko');
        break;
      }
      case 'annehmen': { // Ausgang aus dem Los; „Guthaben“ ist hier das Rundengeld (eigene Festlegung)
        const was = AUSGAENGE[losStrom(z.los).zahl(AUSGAENGE.length)]!;
        const vorher = ich.runde;
        if (was === 'verdoppeln') ich.runde *= 2; else if (was === 'gewinn') ich.runde += RISIKO_GEWINN; else ich.runde = 0;
        s.letzte = { art: 'risiko-aufgedeckt', was, delta: ich.runde - vorher };
        if (was === 'verlust') wechsel(s, 'risiko'); else s.phase = 'drehen';
        break;
      }
      case 'ablehnen': s.phase = 'drehen'; s.letzte = { art: 'risiko-abgelehnt' }; break;
      case 'zusatzstart': { // Begriffe weder aus der Partie noch aus einer schon gespielten Zusatzrunde
        const art = s.folge[s.schritt]!, ausser = [...s.raetsel, ...(s.zus?.raetsel ?? [])].map((r) => r.text);
        const lose = art === 'bonus' ? begriffe(z.los, 1, ausser) : begriffe(z.los, SUPER_BEGRIFFE, ausser);
        s.zus = { art, raetsel: lose, nr: 0, gerufen: [...ERNSTL], slot: 0, geloest: 0 };
        s.phase = art === 'bonus' ? 'bonus-wahl' : 'super'; s.letzte = { art: 'zusatz-start', was: art };
        break;
      }
      case 'bonuswahl':
        s.zus!.gerufen = [...ERNSTL, ...z.k, z.v]; s.phase = 'bonus-raten'; s.letzte = { art: 'bonus-gewaehlt' };
        break;
      case 'bonusloesen': { // Zeit prüft die Oberfläche (kein Uhr-Zugriff in den Regeln); leerer Text = Zeit abgelaufen
        const r = zusatzRaetsel(s), ok = gleicheLoesung(z.text, r), gewinn = ok ? BONUS_GEWINN : 0;
        ich.gesamt += gewinn; s.zus!.gerufen = [...new Set([...s.zus!.gerufen, ...buchstabenIn(r.text)])];
        s.letzte = { art: 'bonus-ergebnis', gewinn, text: r.text }; s.schritt++; zusatzWeiter(s);
        break;
      }
      case 'superloesen':
        if (gleicheLoesung(z.text, zusatzRaetsel(s))) {
          const zs = s.zus!; zs.geloest++; zs.nr++;
          s.letzte = { art: 'super-richtig', geloest: zs.geloest };
          if (zs.geloest >= SUPER_BEGRIFFE) { // Jackpot gleichmäßig an alle
            const jeder = Math.floor(SUPER_JACKPOT / s.n);
            for (const p of s.spieler) p.gesamt += jeder;
            s.letzte = { art: 'super-ende', gewonnen: true, jeder }; s.schritt++; zusatzWeiter(s);
          }
        } else s.letzte = { art: 'super-falsch', text: z.text.trim().slice(0, 80) };
        break;
      case 'superzeit': { // der Nächste ist dran; nach dem letzten Kandidaten ist die Zeit um
        const zs = s.zus!; zs.slot++;
        if (zs.slot >= s.n) { s.letzte = { art: 'super-ende', gewonnen: false, jeder: 0 }; s.schritt++; zusatzWeiter(s); }
        else { s.aktiv = zs.slot; s.letzte = { art: 'super-zeit', slot: zs.slot }; }
        break;
      }
    }
    return s;
  },
  ende(s): Ende {
    if (s.phase !== 'ende') return null;
    const max = Math.max(...s.spieler.map((p) => p.gesamt));
    return { sieger: s.spieler.flatMap((p, i) => (p.gesamt === max ? [i] : [])), grund: 'alle-raetsel' };
  },
  zuege(s) {
    switch (s.phase) {
      case 'rundenende': return [{ t: 'weiter' }];
      case 'ende': return [];
      case 'extradreh': return [{ t: 'extradreh-ja' }, { t: 'extradreh-nein' }];
      case 'pflicht': return [{ t: 'loesen', text: loesung(s) }, { t: 'loesen', text: '' }];
      case 'risiko-betrag': {
        const r = s.spieler[s.aktiv]!.runde;
        return [...new Set([1, Math.ceil(r / 2), r])].map((betrag) => ({ t: 'risiko-setzen', betrag, los: KEIN_LOS }) as Z);
      }
      case 'risiko-antwort': return [{ t: 'antwort', wahl: 0 }, { t: 'antwort', wahl: 1 }];
      case 'risiko-verdeckt': return [{ t: 'annehmen', los: KEIN_LOS }, { t: 'ablehnen' }];
      case 'zusatz-start': return [{ t: 'zusatzstart', los: KEIN_LOS }];
      case 'bonus-wahl': {
        const k = KONSONANTEN.filter((b) => !ERNSTL.includes(b)), v = VOKALE.filter((b) => !ERNSTL.includes(b));
        return [{ t: 'bonuswahl', k: [k[0]!, k[1]!], v: v[0]! }, { t: 'bonuswahl', k: [k[2]!, k[5]!], v: v[2]! }];
      }
      case 'bonus-raten': return [{ t: 'bonusloesen', text: zusatzRaetsel(s).text }, { t: 'bonusloesen', text: '' }];
      case 'super': return [{ t: 'superloesen', text: zusatzRaetsel(s).text }, { t: 'superloesen', text: '' }, { t: 'superzeit' }];
      default: break;
    }
    const z: Z[] = [];
    if (s.phase === 'buchstabe') { for (const b of KONSONANTEN) z.push({ t: 'konsonant', b }); if (s.signal) for (const b of VOKALE) z.push({ t: 'vokal', b }); }
    else {
      if (s.phase === 'drehen') z.push({ t: 'zeitsignal', los: KEIN_LOS });
      for (let f = 0; f < FELDER; f++) z.push({ t: 'drehen', feld: f });
      for (const b of VOKALE) z.push({ t: 'vokal', b });
    }
    z.push({ t: 'loesen', text: loesung(s) });
    return z.filter((x) => this.erlaubt(s, x));
  },
  // Online (netz/partie.ts): Zufall kommt aus dem gemeinsamen Strom aller Geräte (Commit-Reveal), nie vom Spieler. Das Feld beim
  // Drehen, die Frage beim Setzen, der Ausgang beim Annehmen und die Rätsel der Zusatzrunden hängen an einem Los aus dem Strom
  // (sonst ließe sich vorab ausrechnen, was kommt). Offline und gegen den Computer liefert die Oberfläche das Los (losAus).
  zufall: (_s, z) => z.t === 'drehen' || z.t === 'zeitsignal' || z.t === 'risiko-setzen' || z.t === 'annehmen' || z.t === 'zusatzstart',
  mitZufall: (_s, z, strom) => {
    if (z.t === 'drehen') return { t: 'drehen', feld: strom.zahl(FELDER) };
    if (z.t === 'zeitsignal' || z.t === 'risiko-setzen' || z.t === 'annehmen' || z.t === 'zusatzstart') return { ...z, los: losAus(strom) };
    return z;
  },
};

// ── Tafel: 4 Zeilen à 14 Felder, äußere Zeilen 12 breit (wie im Fernsehen). Wörter brechen nie, jede Zeile ist mittig. ──
export type Zelle = { z: string; art: 'aus' | 'b' | 'z' };
const BREITEN = [12, 14, 14, 12];
function umbrechen(woerter: string[], breiten: number[]): string[] | null {
  const zeilen: string[] = []; let akt = '';
  for (const w of woerter) {
    if (akt && akt.length + 1 + w.length <= breiten[zeilen.length]!) { akt += ' ' + w; continue; }
    if (akt) zeilen.push(akt);
    const b = breiten[zeilen.length];
    if (b === undefined || w.length > b) return null;
    akt = w;
  }
  if (akt) zeilen.push(akt);
  return zeilen.length <= breiten.length ? zeilen : null;
}
export function tafel(text: string): Zelle[][] | null {
  const woerter = gross(text).split(/\s+/).filter(Boolean);
  for (const [start, anzahl] of [[1, 1], [1, 2], [0, 3], [1, 3], [0, 4]] as const) {
    const zeilen = umbrechen(woerter, BREITEN.slice(start, start + anzahl));
    if (!zeilen) continue;
    const t: Zelle[][] = Array.from({ length: 4 }, () => Array.from({ length: 14 }, () => ({ z: '', art: 'aus' as const })));
    zeilen.forEach((zeile, k) => {
      const versatz = Math.floor((14 - zeile.length) / 2);
      [...zeile].forEach((c, x) => { t[start + k]![versatz + x] = c === ' ' ? { z: '', art: 'aus' } : { z: c, art: istBuchstabe(c) ? 'b' : 'z' }; });
    });
    return t;
  }
  return null;
}
