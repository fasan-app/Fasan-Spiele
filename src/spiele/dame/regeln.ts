// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Dame auf 8×8 (gemeinfrei). Regeln nur gelesen und geprüft am 05.12.2026, Belege und Abweichungen in docs/recherche/dame.md:
// - 8×8, nur die dunklen Felder (links unten dunkel), je 12 Steine auf den ersten drei Reihen. Spieler 0 (unten, „Weiß“) beginnt.
// - Männer ziehen ein Feld diagonal vorwärts und schlagen nur vorwärts. Wer die letzte Reihe erreicht, wird Dame.
// - Dame (deutsche Regel): Flugdame. Sie zieht beliebig weit diagonal vor und zurück, schlägt aus der Ferne und darf hinter dem
//   geschlagenen Stein auf jedem freien Feld landen.
// - Schlagzwang. Mehrfachsprünge müssen zu Ende gesprungen werden (keine Halbzüge mitten in der Kette); bei mehreren Möglichkeiten
//   hat der Spieler freie Wahl, auch zwischen weniger und mehr Steinen (Pflicht zur Mehrheit nur als Feld des Regelsatzes).
// - Geschlagene Steine bleiben bis zum Ende des Zuges liegen: Kein Stein wird zweimal übersprungen, und sie versperren den Weg.
// - Erreicht ein Mann im Mehrfachsprung die letzte Reihe, endet der Zug dort; die Umwandlung schlägt nicht sofort weiter.
// - Verloren hat, wer keinen Stein mehr hat oder nicht ziehen kann (Pattsituation = Verlust) oder aufgibt.
// - Remis: dieselbe Stellung zum dritten Mal mit demselben Spieler am Zug, oder 25 Züge je Seite (50 Halbzüge) ohne Schlag, ohne
//   Umwandlung und ohne Männerzug. Remis durch Einigung gibt es hier nicht.
// Ein Zug ist vollständig: der Weg über alle Landefelder (bei einfachem Ziehen zwei Felder). Aus dem Weg folgen die geschlagenen
// Steine eindeutig, so bleibt jede Partie eine Folge einfacher Züge (Zugkette, Laden = Nachrechnen). MPL-2.0
import type { Ende, Regeln } from '../../kern/regeln';
import { bereinige, klasse as klasseVon, type Regelsatz, type Varianten } from '../../kern/varianten';

export const GROESSE = 8;
export const FELDER = GROESSE * GROESSE;
export const OHNE_SCHLAG_REMIS = 50; // Halbzüge

/** Spieleinstellungen. Standard und Vorlage „deutsch“ = deutsche Dame; die anderen Vorlagen sind verbreitete Spielweisen der Quellen
 *  (docs/recherche/dame.md). Gewertet wird nur, was genau einer Vorlage entspricht (kern/varianten.ts). */
export const VARIANTEN: Varianten = {
  felder: {
    dame: { werte: ['flug', 'einfach'], standard: 'flug' },
    rueckwaerts: { werte: ['aus', 'an'], standard: 'aus' },
    mehrheit: { werte: ['frei', 'pflicht'], standard: 'frei' },
  },
  vorlagen: {
    deutsch: { dame: 'flug', rueckwaerts: 'aus', mehrheit: 'frei' },
    einfach: { dame: 'einfach', rueckwaerts: 'aus', mehrheit: 'frei' },
    international: { dame: 'flug', rueckwaerts: 'an', mehrheit: 'pflicht' },
  },
};
export const wertungsKlasse = (s: Pick<DameZustand, 'regelsatz'>) => klasseVon(VARIANTEN, s.regelsatz);

/** Feld = Reihe * 8 + Spalte; Reihe 0 oben (dort beginnt Spieler 1), Reihe 7 unten (dort beginnt Spieler 0). */
export const reihe = (f: number) => f >> 3;
export const spalte = (f: number) => f & 7;
export const istDunkel = (f: number) => ((reihe(f) + spalte(f)) & 1) === 1;
export const DUNKEL: number[] = Array.from({ length: FELDER }, (_, f) => f).filter(istDunkel);

/** Inhalt eines Feldes: -1 leer, 0/1 Mann von Spieler 0/1, 2/3 Dame von Spieler 0/1. */
export const besitzer = (v: number) => v & 1;
export const istDame = (v: number) => v >= 2;

export interface DameZug { pfad: number[] }
export interface DameZustand {
  brett: number[];
  amZug: number;
  regelsatz: Regelsatz;
  /** Halbzüge seit dem letzten Schlag, der letzten Umwandlung oder dem letzten Männerzug */
  ohneSchlag: number;
  /** Stellungen seit dem letzten unumkehrbaren Zug, für die Wiederholung */
  verlauf: string[];
  letzter: DameZug | null;
  /** im letzten Zug geschlagene Steine: [Feld, Inhalt] (für die Anzeige) */
  genommen: [number, number][];
  ende: Ende;
}

const RICHTUNGEN: [number, number][] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
/** Vorwärts = Reihe kleiner für Spieler 0, größer für Spieler 1. */
const vor = (p: number) => (p === 0 ? -1 : 1);
const letzteReihe = (p: number) => (p === 0 ? 0 : GROESSE - 1);
const drin = (r: number, c: number) => r >= 0 && r < GROESSE && c >= 0 && c < GROESSE;

export const anzahl = (b: number[], p: number) => b.reduce((n, v) => n + (v >= 0 && besitzer(v) === p ? 1 : 0), 0);
const schluessel = (b: number[], p: number) => { let k = ''; for (const f of DUNKEL) k += String.fromCharCode(49 + b[f]!); return k + p; };

/** Landefelder und geschlagener Stein für Schlagwege: alle Sprünge von `pos` aus. */
function spruenge(b: number[], p: number, pos: number, start: number, dame: boolean, genommen: number[], satz: Regelsatz): { nach: number; schlag: number }[] {
  const aus: { nach: number; schlag: number }[] = [];
  const leer = (f: number) => b[f]! < 0 || f === start;
  const r0 = reihe(pos), c0 = spalte(pos);
  for (const [dr, dc] of RICHTUNGEN) {
    if (!dame && dr !== vor(p) && satz.rueckwaerts !== 'an') continue;
    let r = r0 + dr, c = c0 + dc;
    if (dame && satz.dame === 'flug') while (drin(r, c) && leer(r * 8 + c)) { r += dr; c += dc; }
    if (!drin(r, c)) continue;
    const f = r * 8 + c, v = b[f]!;
    if (leer(f) || besitzer(v) === p || genommen.includes(f)) continue;
    r += dr; c += dc;
    while (drin(r, c) && leer(r * 8 + c)) {
      aus.push({ nach: r * 8 + c, schlag: f });
      if (!dame || satz.dame !== 'flug') break;
      r += dr; c += dc;
    }
  }
  return aus;
}

function schlagWege(b: number[], p: number, start: number, satz: Regelsatz): number[][] {
  const dame = istDame(b[start]!), wege: number[][] = [];
  const lauf = (pos: number, pfad: number[], genommen: number[]): boolean => {
    let weiter = false;
    for (const { nach, schlag } of spruenge(b, p, pos, start, dame, genommen, satz)) {
      weiter = true;
      const neu = [...pfad, nach];
      // Ein Mann, der die letzte Reihe erreicht, bleibt dort stehen (Umwandlung beendet den Zug).
      if ((!dame && reihe(nach) === letzteReihe(p)) || !lauf(nach, neu, [...genommen, schlag])) wege.push(neu);
    }
    return weiter;
  };
  lauf(start, [start], []);
  return wege;
}

function stilleZuege(b: number[], p: number, satz: Regelsatz): number[][] {
  const aus: number[][] = [];
  for (let f = 0; f < FELDER; f++) {
    const v = b[f]!;
    if (v < 0 || besitzer(v) !== p) continue;
    const dame = istDame(v), r0 = reihe(f), c0 = spalte(f);
    for (const [dr, dc] of RICHTUNGEN) {
      if (!dame && dr !== vor(p)) continue;
      let r = r0 + dr, c = c0 + dc;
      while (drin(r, c) && b[r * 8 + c]! < 0) {
        aus.push([f, r * 8 + c]);
        if (!dame || satz.dame !== 'flug') break;
        r += dr; c += dc;
      }
    }
  }
  return aus;
}

interface Analyse { zuege: DameZug[]; schlag: boolean }
const zwischen = new WeakMap<DameZustand, Analyse>();
function analyse(s: DameZustand): Analyse {
  if (s.ende) return { zuege: [], schlag: false };
  let a = zwischen.get(s);
  if (a) return a;
  const p = s.amZug;
  let wege: number[][] = [];
  for (let f = 0; f < FELDER; f++) if (s.brett[f]! >= 0 && besitzer(s.brett[f]!) === p) wege.push(...schlagWege(s.brett, p, f, s.regelsatz));
  const schlag = wege.length > 0;
  if (schlag) {
    if (s.regelsatz.mehrheit === 'pflicht') { const m = Math.max(...wege.map((w) => w.length)); wege = wege.filter((w) => w.length === m); }
  } else wege = stilleZuege(s.brett, p, s.regelsatz);
  a = { zuege: wege.map((pfad) => ({ pfad })), schlag };
  zwischen.set(s, a);
  return a;
}
/** Muss der Spieler am Zug schlagen? */
export const muss = (s: DameZustand) => analyse(s).schlag;

/** Felder der Steine, die ein Weg überspringt (auf dem Brett vor dem Zug). */
export function schlagfelder(b: number[], pfad: number[]): number[] {
  const aus: number[] = [];
  for (let i = 1; i < pfad.length; i++) {
    const a = pfad[i - 1]!, z = pfad[i]!, dr = Math.sign(reihe(z) - reihe(a)), dc = Math.sign(spalte(z) - spalte(a));
    for (let r = reihe(a) + dr, c = spalte(a) + dc; r !== reihe(z) || c !== spalte(z); r += dr, c += dc) if (b[r * 8 + c]! >= 0) aus.push(r * 8 + c);
  }
  return aus;
}

const gleich = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);
const istZug = (z: unknown): z is DameZug => {
  const o = z as DameZug;
  return !!o && typeof o === 'object' && Array.isArray(o.pfad) && o.pfad.length >= 2 && o.pfad.length <= 40 && o.pfad.every((f) => Number.isInteger(f) && f >= 0 && f < FELDER);
};

export const dameRegeln: Regeln<DameZustand, DameZug> = {
  id: 'dame',
  version: 1,
  start: (_spieler, optionen) => {
    const b = Array(FELDER).fill(-1) as number[];
    for (const f of DUNKEL) { if (reihe(f) < 3) b[f] = 1; else if (reihe(f) > 4) b[f] = 0; }
    const k = schluessel(b, 0);
    return { brett: b, amZug: Number(optionen?.beginner ?? 0) === 1 ? 1 : 0, regelsatz: bereinige(VARIANTEN, optionen?.regelsatz), ohneSchlag: 0, verlauf: [k], letzter: null, genommen: [], ende: null };
  },
  amZug: (s) => s.amZug,
  erlaubt: (s, z) => istZug(z) && analyse(s).zuege.some((x) => gleich(x.pfad, z.pfad)),
  zuege: (s) => analyse(s).zuege,
  ziehe(s, z) {
    const p = s.amZug, q = 1 - p, b = s.brett.slice();
    const weg = z.pfad, von = weg[0]!, nach = weg[weg.length - 1]!, v = b[von]!;
    const felder = schlagfelder(s.brett, weg), genommen = felder.map((f) => [f, s.brett[f]!] as [number, number]);
    for (const f of felder) b[f] = -1;
    b[von] = -1;
    const wandelt = !istDame(v) && reihe(nach) === letzteReihe(p);
    b[nach] = wandelt ? v + 2 : v;
    const umkehrbar = istDame(v) && !felder.length;
    const ohneSchlag = umkehrbar ? s.ohneSchlag + 1 : 0;
    const k = schluessel(b, q), verlauf = umkehrbar ? [...s.verlauf, k] : [k];
    const n: DameZustand = { brett: b, amZug: q, regelsatz: s.regelsatz, ohneSchlag, verlauf, letzter: z, genommen, ende: null };
    if (anzahl(b, q) === 0) n.ende = { sieger: [p], grund: 'steine' };
    else if (!analyse(n).zuege.length) n.ende = { sieger: [p], grund: 'blockiert' };
    else if (verlauf.filter((x) => x === k).length >= 3) n.ende = { sieger: [], grund: 'wiederholung' };
    else if (ohneSchlag >= OHNE_SCHLAG_REMIS) n.ende = { sieger: [], grund: 'zuege' };
    return n;
  },
  ende: (s) => s.ende,
};
