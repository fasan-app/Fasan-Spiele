// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Glücksrad nach dem Fernsehformat: Rad mit Beträgen, Bankrott, Aussetzen und Joker; Konsonanten raten, Vokale
// kaufen, Rätsel lösen. Reine Regeln nach dem Vertrag in kern/regeln.ts: Das Feld, auf dem das Rad stehen bleibt, ist Teil des Zuges
// und kommt aus dem Zufallsstrom der Partie (nie aus Sensoren). So lässt sich jede Partie aus ihren Zügen nachrechnen. MPL-2.0
import type { Regeln, Ende } from '../../kern/regeln';
import type { Raetsel } from './raetsel';
import { bereinige, klasse as klasseVon, FREI, type Regelsatz, type Varianten } from '../../kern/varianten';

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
/** Spieleinstellungen: Rundenzahl und Joker. Das Fernsehen kannte mehr (Risiko, Überraschungspreis, Zusatzrunden, siehe A28); sie kommen
 *  als weitere Felder dazu. Gewertet wird nur, was genau einer Vorlage entspricht (kern/varianten.ts). Joker „aus“: Das Feld zeigt dann
 *  den mittleren Betrag der Runde (eigene Festlegung, nicht aus dem Fernsehen). */
export const VARIANTEN: Varianten = {
  felder: { runden: { werte: [1, 2, 3, 4, 5], standard: 3 }, joker: { werte: ['an', 'aus'], standard: 'an' } },
  vorlagen: { klassisch: { runden: 3, joker: 'an' }, kurz: { runden: 1, joker: 'an' }, lang: { runden: 5, joker: 'an' } },
};
export type Feld = { t: 'geld'; betrag: number } | { t: 'bankrott' } | { t: 'aussetzen' } | { t: 'joker' };
export function rad(runde: number, satz?: Regelsatz): Feld[] {
  const w = WERTE[Math.min(runde, WERTE.length - 1)]!;
  return MUSTER.map((m0): Feld => { const m = m0 === 'J' && satz?.joker === 'aus' ? '5' : m0; return (m === 'B' ? { t: 'bankrott' } : m === 'A' ? { t: 'aussetzen' } : m === 'J' ? { t: 'joker' } : { t: 'geld', betrag: w[Number(m)]! }); });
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
  | { art: 'geloest'; gewinn: number; aufgedeckt: boolean } | { art: 'falsch'; text: string } | { art: 'neue-runde' };
export interface Stand { runde: number; gesamt: number; joker: number }
export interface S {
  n: number; raetsel: Raetsel[]; regelsatz: Regelsatz; nr: number; aktiv: number; beginner: number;
  phase: 'drehen' | 'buchstabe' | 'rundenende' | 'ende';
  betrag: number; gerufen: string[]; spieler: Stand[];
  /** was zuletzt geschah und wer es tat (für Anzeige und Ton) */
  letzte: Ereignis; wer: number;
}
export type Z = { t: 'drehen'; feld: number } | { t: 'konsonant'; b: string } | { t: 'vokal'; b: string } | { t: 'loesen'; text: string } | { t: 'weiter' };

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

function naechster(s: S) { s.aktiv = (s.aktiv + 1) % s.n; s.phase = 'drehen'; s.betrag = 0; }
function rundeFertig(s: S, g: number, aufgedeckt: boolean) {
  const gewinn = s.spieler[g]!.runde + PRAEMIE;
  s.spieler[g]!.gesamt += gewinn;
  for (const p of s.spieler) { p.runde = 0; p.joker = 0; } // Joker (früher „Extradreh“) gilt nur bis zum Rundenende
  s.gerufen = [...new Set([...s.gerufen, ...buchstabenIn(loesung(s))])];
  s.phase = s.nr + 1 < s.raetsel.length ? 'rundenende' : 'ende';
  s.letzte = { art: 'geloest', gewinn, aufgedeckt }; s.wer = g; s.betrag = 0;
}

export const regeln: Regeln<S, Z> = {
  id: 'gluecksrad', version: 1,
  start(spieler, optionen) {
    const satz = bereinige(VARIANTEN, optionen?.regelsatz);
    const raetsel = ((optionen?.raetsel as Raetsel[] | undefined) ?? []).slice(0, Number(satz.runden));
    if (!raetsel.length) throw new Error('Glücksrad braucht mindestens ein Rätsel');
    const n = Math.max(1, Math.min(3, spieler)), beginner = Math.max(0, Math.min(n - 1, Number(optionen?.beginner ?? 0)));
    return { n, raetsel, regelsatz: satz, nr: 0, aktiv: beginner, beginner, phase: 'drehen', betrag: 0, gerufen: [], spieler: Array.from({ length: n }, () => ({ runde: 0, gesamt: 0, joker: 0 })), letzte: { art: 'start' }, wer: beginner };
  },
  amZug: (s) => s.aktiv,
  erlaubt(s, z) {
    switch (z.t) {
      case 'weiter': return s.phase === 'rundenende';
      case 'drehen': return s.phase === 'drehen' && Number.isInteger(z.feld) && z.feld >= 0 && z.feld < FELDER && konsonantenOffen(s).length > 0;
      case 'konsonant': return s.phase === 'buchstabe' && KONSONANTEN.includes(z.b) && !s.gerufen.includes(z.b);
      case 'vokal': return s.phase === 'drehen' && VOKALE.includes(z.b) && !s.gerufen.includes(z.b) && s.spieler[s.aktiv]!.runde >= vokalPreis(s);
      case 'loesen': return (s.phase === 'drehen' || s.phase === 'buchstabe') && typeof z.text === 'string' && z.text.length <= 200;
      default: return false;
    }
  },
  ziehe(alt, z) {
    if (!this.erlaubt(alt, z)) throw new Error(`Zug nicht erlaubt: ${JSON.stringify(z)}`);
    const s: S = JSON.parse(JSON.stringify(alt)) as S, ich = s.spieler[s.aktiv]!;
    s.wer = s.aktiv;
    switch (z.t) {
      case 'weiter':
        s.nr++; s.gerufen = []; s.beginner = (s.beginner + 1) % s.n; s.aktiv = s.beginner; s.wer = s.aktiv; s.phase = 'drehen'; s.betrag = 0;
        s.letzte = { art: 'neue-runde' };
        break;
      case 'drehen': {
        const f = rad(s.nr, s.regelsatz)[z.feld]!;
        if (f.t === 'geld') { s.phase = 'buchstabe'; s.betrag = f.betrag; s.letzte = { art: 'geld', betrag: f.betrag }; }
        else if (f.t === 'joker') { ich.joker++; s.letzte = { art: 'joker' }; }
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
        const kosten = vokalPreis(s); ich.runde -= kosten; s.gerufen.push(z.b);
        const anzahl = anzahlIn(s, z.b);
        s.letzte = { art: 'vokal', b: z.b, anzahl, kosten };
        if (!anzahl) naechster(s);
        else if (!offen(s).length) rundeFertig(s, s.aktiv, true);
        break;
      }
      case 'loesen':
        if (vergleichbar(z.text) === vergleichbar(loesung(s)) && vergleichbar(z.text).length > 0) rundeFertig(s, s.aktiv, false);
        else { s.letzte = { art: 'falsch', text: z.text.trim().slice(0, 80) }; naechster(s); }
        break;
    }
    return s;
  },
  ende(s): Ende {
    if (s.phase !== 'ende') return null;
    const max = Math.max(...s.spieler.map((p) => p.gesamt));
    return { sieger: s.spieler.flatMap((p, i) => (p.gesamt === max ? [i] : [])), grund: 'Alle Rätsel gelöst' };
  },
  zuege(s) {
    if (s.phase === 'rundenende') return [{ t: 'weiter' }];
    if (s.phase === 'ende') return [];
    const z: Z[] = [];
    if (s.phase === 'buchstabe') for (const b of KONSONANTEN) z.push({ t: 'konsonant', b });
    else {
      for (let f = 0; f < FELDER; f++) z.push({ t: 'drehen', feld: f });
      for (const b of VOKALE) z.push({ t: 'vokal', b });
    }
    z.push({ t: 'loesen', text: loesung(s) });
    return z.filter((x) => this.erlaubt(s, x));
  },
  // Online (netz/partie.ts): Das Feld beim Drehen kommt aus dem gemeinsamen Zufall aller Geräte (Commit-Reveal); was der
  // Drehende als Feld mitschickt, zählt nicht. Offline und gegen den Computer bleibt alles wie bisher (ziehe nutzt das Feld).
  zufall: (_s, z) => z.t === 'drehen',
  mitZufall: (_s, z, strom) => (z.t === 'drehen' ? { t: 'drehen', feld: strom.zahl(FELDER) } : z),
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
