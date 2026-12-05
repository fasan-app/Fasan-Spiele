// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Glücksrad nach dem Fernsehformat: Rad mit Beträgen, Bankrott, Aussetzen und Joker; Konsonanten raten, Vokale
// kaufen, Rätsel lösen. Reine Regeln nach dem Vertrag in kern/regeln.ts: Das Feld, auf dem das Rad stehen bleibt, ist Teil des Zuges
// und kommt aus dem Zufallsstrom der Partie (nie aus Sensoren). So lässt sich jede Partie aus ihren Zügen nachrechnen. MPL-2.0
import type { Regeln, Ende } from '../../kern/regeln';
import type { Raetsel } from './raetsel';
import { bereinige, klasse as klasseVon, FREI, type Regelsatz, type Varianten } from '../../kern/varianten';
import {
  ERNSTL, PREISE, FRAGEN, AUSGAENGE, BONUS_GEWINN, SUPER_JACKPOT, RISIKO_GEWINN, SUPER_BEGRIFFE, LOS, KEIN_LOS, losAus, losStrom, begriffe, type Ausgang,
} from './zusatz';

export const KONSONANTEN = 'BCDFGHJKLMNPQRSTVWXYZ'.split('');
export const VOKALE = 'AEIOUÄÖÜ'.split('');
export const VOKAL_PREIS = 250, PRAEMIE = 500;
/** Beträge je Runde; in Runde 3 steht das meiste Geld auf dem Rad (wie im Fernsehen: 500, 1.000, 1.500 als Höchstwerte). */
export const WERTE = [
  [50, 100, 150, 200, 250, 300, 350, 400, 450, 500],
  [100, 150, 200, 250, 300, 400, 500, 600, 750, 1000],
  [150, 200, 300, 400, 500, 600, 750, 900, 1250, 1500],
];
// 24 Felder: 18 Beträge, 3 × Bankrott, 2 × Aussetzen, 1 × Joker – verteilt, damit die Sonderfelder nie nebeneinander liegen.
const MUSTER = ['3', '7', 'B', '1', '5', 'A', '9', '2', '6', 'B', '0', '8', 'J', '4', '1', '7', 'B', '3', 'A', '5', '8', '2', '6', '4'];
export const FELDER = MUSTER.length;
/** Spieleinstellungen: Rundenzahl, Joker und die Sonderfelder und Zusatzrunden aus dem Fernsehen (A28). Jedes neue Feld steht
 *  standardmäßig auf „aus“: Ohne Zutun bleiben Rad und Ablauf wie bisher. Gewertet wird nur, was genau einer Vorlage entspricht
 *  (kern/varianten.ts); die Vorlagen kennen die neuen Felder nicht, jede Mischung damit ist „frei“. Joker „aus“: Das Feld zeigt dann
 *  den mittleren Betrag der Runde (eigene Festlegung, nicht aus dem Fernsehen). Einzelheiten und Lücken: zusatz.ts.
 *  - vokalfeld: Rad-Feld, das einen Vokal gratis erlaubt.
 *  - ueberraschung: Rad-Feld mit Preis, der nicht mehr verloren geht.
 *  - risiko: Rad-Feld; „frage“ = Betrag setzen und Zweierfrage, „verdeckt“ = verdecktes Feld annehmen oder ablehnen.
 *  - bonus: Bonusrunde des Tagessiegers nach dem letzten Rätsel (ERNSTL plus zwei Konsonanten und ein Vokal, 15 s).
 *  - superspiel: Superspiel aller (fünf Begriffe, ERNSTL, 90 s) nach dem letzten Rätsel und der Bonusrunde. */
export const VARIANTEN: Varianten = {
  felder: {
    runden: { werte: [1, 2, 3, 4, 5], standard: 3 }, joker: { werte: ['an', 'aus'], standard: 'an' },
    vokalfeld: { werte: ['aus', 'an'], standard: 'aus' }, ueberraschung: { werte: ['aus', 'an'], standard: 'aus' },
    risiko: { werte: ['aus', 'frage', 'verdeckt'], standard: 'aus' },
    bonus: { werte: ['aus', 'an'], standard: 'aus' }, superspiel: { werte: ['aus', 'an'], standard: 'aus' },
  },
  vorlagen: { klassisch: { runden: 3, joker: 'an' }, kurz: { runden: 1, joker: 'an' }, lang: { runden: 5, joker: 'an' } },
};
export type Feld = { t: 'geld'; betrag: number } | { t: 'bankrott' } | { t: 'aussetzen' } | { t: 'joker' } | { t: 'vokal' } | { t: 'ueberraschung' } | { t: 'risiko' };
/** Plätze der neuen Sonderfelder auf dem Rad: Sie ersetzen je einen Betrag, dessen Nachbarn keine Sonderfelder sind (eigene Festlegung). */
const PLATZ = { vokal: 21, ueberraschung: 14, risiko: 7 } as const;
export function rad(runde: number, satz?: Regelsatz): Feld[] {
  const w = WERTE[Math.min(runde, WERTE.length - 1)]!;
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
  | { art: 'joker-rettet'; vor: 'bankrott' | 'aussetzen' }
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
export interface Stand { runde: number; gesamt: number; joker: number; /** Nummern der gewonnenen Überraschungspreise (PREISE) */ preise: number[] }
/** Bonusrunde oder Superspiel: eigene Rätsel, aufgedeckte Buchstaben, Stand. */
export interface Zusatz { art: 'bonus' | 'super'; raetsel: Raetsel[]; nr: number; gerufen: string[]; slot: number; geloest: number }
export type Phase =
  | 'drehen' | 'buchstabe' | 'rundenende' | 'ende'
  | 'vokalfrei' | 'risiko-betrag' | 'risiko-antwort' | 'risiko-verdeckt'
  | 'zusatz-start' | 'bonus-wahl' | 'bonus-raten' | 'super';
export interface S {
  n: number; raetsel: Raetsel[]; regelsatz: Regelsatz; nr: number; aktiv: number; beginner: number;
  phase: Phase;
  betrag: number; gerufen: string[]; spieler: Stand[];
  /** Risiko mit Frage: Nummer der Frage (FRAGEN) und gesetzter Betrag; bereits gestellte Fragen */
  frage: { nr: number; betrag: number } | null; gefragt: number[];
  /** Zusatzrunden dieser Partie in Reihenfolge, nächster Schritt, laufende oder zuletzt gespielte Zusatzrunde */
  folge: ('bonus' | 'super')[]; schritt: number; zus: Zusatz | null;
  /** was zuletzt geschah und wer es tat (für Anzeige und Ton) */
  letzte: Ereignis; wer: number;
}
export type Z =
  | { t: 'drehen'; feld: number } | { t: 'konsonant'; b: string } | { t: 'vokal'; b: string } | { t: 'loesen'; text: string } | { t: 'weiter' }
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
/** Sind alle Konsonanten aufgedeckt, gibt es Vokale umsonst – sonst könnte niemand weiterspielen. */
export const vokalPreis = (s: S) => (konsonantenOffen(s).length === 0 ? 0 : VOKAL_PREIS);
/** Anteil der aufgedeckten Buchstabenfelder (für Computer und Anzeige) */
export function sichtbarAnteil(s: S): number {
  const alle = [...gross(loesung(s))].filter(istBuchstabe);
  return alle.length ? alle.filter((b) => s.gerufen.includes(b)).length / alle.length : 1;
}
const anzahlIn = (s: S, b: string) => [...gross(loesung(s))].filter((c) => c === b).length;

function naechster(s: S) { s.aktiv = (s.aktiv + 1) % s.n; s.phase = 'drehen'; s.betrag = 0; s.frage = null; }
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
  return gleich.includes(s.wer) ? s.wer : gleich[0]!;
}
function rundeFertig(s: S, g: number, aufgedeckt: boolean) {
  const gewinn = s.spieler[g]!.runde + PRAEMIE;
  s.spieler[g]!.gesamt += gewinn;
  for (const p of s.spieler) { p.runde = 0; p.joker = 0; } // Joker (früher „Extradreh“) gilt nur bis zum Rundenende
  s.gerufen = [...new Set([...s.gerufen, ...buchstabenIn(loesung(s))])];
  // Mit Zusatzrunden folgt nach dem letzten Rätsel noch „weiter“ (die Anzeige zeigt das Ergebnis), dann die Zusatzrunde.
  s.phase = s.nr + 1 < s.raetsel.length || s.folge.length ? 'rundenende' : 'ende';
  s.letzte = { art: 'geloest', gewinn, aufgedeckt }; s.wer = g; s.betrag = 0; s.frage = null;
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
  id: 'gluecksrad', version: 1,
  start(spieler, optionen) {
    const satz = bereinige(VARIANTEN, optionen?.regelsatz);
    const raetsel = ((optionen?.raetsel as Raetsel[] | undefined) ?? []).slice(0, Number(satz.runden));
    if (!raetsel.length) throw new Error('Glücksrad braucht mindestens ein Rätsel');
    const n = Math.max(1, Math.min(3, spieler)), beginner = Math.max(0, Math.min(n - 1, Number(optionen?.beginner ?? 0)));
    const folge: S['folge'] = [...(satz.bonus === 'an' ? ['bonus' as const] : []), ...(satz.superspiel === 'an' ? ['super' as const] : [])];
    return {
      n, raetsel, regelsatz: satz, nr: 0, aktiv: beginner, beginner, phase: 'drehen', betrag: 0, gerufen: [],
      spieler: Array.from({ length: n }, () => ({ runde: 0, gesamt: 0, joker: 0, preise: [] })),
      frage: null, gefragt: [], folge, schritt: 0, zus: null, letzte: { art: 'start' }, wer: beginner,
    };
  },
  amZug: (s) => s.aktiv,
  erlaubt(s, z) {
    switch (z.t) {
      case 'weiter': return s.phase === 'rundenende';
      case 'drehen': return s.phase === 'drehen' && Number.isInteger(z.feld) && z.feld >= 0 && z.feld < FELDER && konsonantenOffen(s).length > 0;
      case 'konsonant': return s.phase === 'buchstabe' && KONSONANTEN.includes(z.b) && !s.gerufen.includes(z.b);
      case 'vokal': return (s.phase === 'vokalfrei' || (s.phase === 'drehen' && s.spieler[s.aktiv]!.runde >= vokalPreis(s))) && VOKALE.includes(z.b) && !s.gerufen.includes(z.b);
      case 'loesen': return (s.phase === 'drehen' || s.phase === 'buchstabe' || s.phase === 'vokalfrei') && typeof z.text === 'string' && z.text.length <= 200;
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
        else if (ich.joker > 0) { ich.joker--; s.letzte = { art: 'joker-rettet', vor: f.t }; }
        else { if (f.t === 'bankrott') ich.runde = 0; s.letzte = { art: f.t }; naechster(s); }
        break;
      }
      case 'konsonant': {
        s.gerufen.push(z.b);
        const anzahl = anzahlIn(s, z.b);
        if (anzahl) {
          const gewinn = anzahl * s.betrag; ich.runde += gewinn; s.phase = 'drehen'; s.betrag = 0;
          s.letzte = { art: 'treffer', b: z.b, anzahl, gewinn };
          if (!offen(s).length) rundeFertig(s, s.aktiv, true);
        } else { s.letzte = { art: 'fehlt', b: z.b }; naechster(s); }
        break;
      }
      case 'vokal': {
        const kosten = s.phase === 'vokalfrei' ? 0 : vokalPreis(s); ich.runde -= kosten; s.gerufen.push(z.b); s.phase = 'drehen';
        const anzahl = anzahlIn(s, z.b);
        s.letzte = { art: 'vokal', b: z.b, anzahl, kosten };
        if (!anzahl) naechster(s);
        else if (!offen(s).length) rundeFertig(s, s.aktiv, true);
        break;
      }
      case 'loesen':
        if (gleicheLoesung(z.text, s.raetsel[s.nr]!)) rundeFertig(s, s.aktiv, false);
        else { s.letzte = { art: 'falsch', text: z.text.trim().slice(0, 80) }; naechster(s); }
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
        if (richtig) { s.phase = 'drehen'; s.frage = null; } else naechster(s);
        break;
      }
      case 'annehmen': { // Ausgang aus dem Los; „Guthaben“ ist hier das Rundengeld (eigene Festlegung)
        const was = AUSGAENGE[losStrom(z.los).zahl(AUSGAENGE.length)]!;
        const vorher = ich.runde;
        if (was === 'verdoppeln') ich.runde *= 2; else if (was === 'gewinn') ich.runde += RISIKO_GEWINN; else ich.runde = 0;
        s.letzte = { art: 'risiko-aufgedeckt', was, delta: ich.runde - vorher };
        if (was === 'verlust') naechster(s); else s.phase = 'drehen';
        break;
      }
      case 'ablehnen': s.phase = 'drehen'; s.letzte = { art: 'risiko-abgelehnt' }; break;
      case 'zusatzstart': {
        const art = s.folge[s.schritt]!, ausser = s.raetsel.map((r) => r.text);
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
    return { sieger: s.spieler.flatMap((p, i) => (p.gesamt === max ? [i] : [])), grund: 'Alle Rätsel gelöst' };
  },
  zuege(s) {
    switch (s.phase) {
      case 'rundenende': return [{ t: 'weiter' }];
      case 'ende': return [];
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
    if (s.phase === 'buchstabe') for (const b of KONSONANTEN) z.push({ t: 'konsonant', b });
    else {
      for (let f = 0; f < FELDER; f++) z.push({ t: 'drehen', feld: f });
      for (const b of VOKALE) z.push({ t: 'vokal', b });
    }
    z.push({ t: 'loesen', text: loesung(s) });
    return z.filter((x) => this.erlaubt(s, x));
  },
  // Online (netz/partie.ts): Zufall kommt aus dem gemeinsamen Strom aller Geräte (Commit-Reveal), nie vom Spieler. Das Feld beim
  // Drehen, die Frage beim Setzen, der Ausgang beim Annehmen und die Rätsel der Zusatzrunden hängen an einem Los aus dem Strom
  // (sonst ließe sich vorab ausrechnen, was kommt). Offline und gegen den Computer liefert die Oberfläche das Los (losAus).
  zufall: (_s, z) => z.t === 'drehen' || z.t === 'risiko-setzen' || z.t === 'annehmen' || z.t === 'zusatzstart',
  mitZufall: (_s, z, strom) => {
    if (z.t === 'drehen') return { t: 'drehen', feld: strom.zahl(FELDER) };
    if (z.t === 'risiko-setzen' || z.t === 'annehmen' || z.t === 'zusatzstart') return { ...z, los: losAus(strom) };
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
