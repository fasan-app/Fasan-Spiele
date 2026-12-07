// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Sperrsteine: Würfelspiel auf einem Wegenetz. Wer zuerst eine Figur ins Ziel oben bringt, gewinnt. Schwarze
// Sperrsteine versperren die Wege; wer genau auf einem landet, nimmt ihn und setzt ihn woanders hin. Gegnerische Figuren werden
// geschlagen und müssen zurück ins Haus.
// Grundregeln der Spielidee (Würfelspiel mit Sperrsteinen, nur lesend recherchiert am 05.12.2026): Wikipedia „Malefiz“,
// https://en.wikipedia.org/wiki/Malefiz – genaue Augenzahl, Richtung frei, aber kein Zurück im selben Zug; Figuren überspringen,
// Sperrsteine nicht; geschlagene Figuren zurück ins Haus; genommene Sperrsteine auf ein freies Feld außer der untersten Reihe;
// kein Zug möglich → aussetzen; das erste Feld vor dem Haus zählt als erster Schritt. Der Name ist eigen („Sperrsteine“); das Wegenetz folgt dem
// Vorbild (Foto des Nutzers), die Gestaltung ist eigen. Das Brett ist nicht für alle Häuser gleich weit (wie das Vorbild); zu zweit sitzen
// die Spieler spiegelgleich (Haus 0 und 3).
// Reine Regeln nach dem Vertrag in kern/regeln.ts: Der Wurf ist ein eigener Zug (Augen aus dem Zufallsstrom der Partie), so lässt
// sich jede Partie aus ihren Zügen nachrechnen. MPL-2.0
import type { Regeln, Ende } from '../../kern/regeln';

/** Bauplan des Bretts von unten (Reihe 0) nach oben: je Reihe die Spalten mit Feldern; eine Spanne „a-b“ ist ein waagerechter Weg,
 *  einzelne Zahlen sind Felder, die nur senkrecht verbinden. Wegenetz nach dem Spielplan des Vorbilds (Foto des Nutzers, 06.12.2026):
 *  17 Spalten, unten die 17er-Reihe, darüber Stockwerke mit Verbindungen, oben zwei Reihen, die nur an den Rändern verbunden sind,
 *  Ziel mittig darüber. Das Brett ist spiegelgleich; die vier Häuser liegen unter der untersten Reihe (Spalte 2, 6, 10, 14). */
const BAUPLAN: string[] = [
  '0-16', // 0: unterste Reihe (hier darf kein Sperrstein liegen)
  '0 4 8 12 16',
  '0-16',
  '2 6 10 14',
  '2-14',
  '4 12',
  '4-12',
  '6 10',
  '6-10',
  '8',
  '0-16',
  '0 16',
  '0-16',
  '8', // 13: Ziel
];
export const BREITE = 17; // Spalten 0–16
export const HOEHE = BAUPLAN.length;
export const HAUS_X = [2, 6, 10, 14];
export const FIGUREN = 5;
export const MAX_SPIELER = 4;
/** Welche Häuser bei wie vielen Spielern besetzt sind. Haus 0 und 3 (sowie 1 und 2) sind spiegelgleich gleich weit vom Ziel (Test). Bei zwei Spielern je eins pro
 *  Hälfte (spiegelgleich). Bei drei hat einer seine Hälfte für sich (unten weniger Gedränge, in Probeläufen ein Vorteil); welches
 *  Haus frei bleibt, entscheidet darum der Zufall der Partie (Option „frei“, 0–3). */
export function haeuser(n: number, frei = 3): number[] {
  if (n === 2) return [0, 3];
  if (n === 3) return [0, 1, 2, 3].filter((h) => h !== frei);
  return [0, 1, 2, 3];
}

export interface Feld { x: number; y: number }
function baue() {
  const felder: Feld[] = [];
  const index = new Map<string, number>();
  BAUPLAN.forEach((zeile, y) => {
    const xs = zeile.split(' ').flatMap((teil) => { const [a, b = a] = teil.split('-').map(Number); return Array.from({ length: b! - a! + 1 }, (_, i) => a! + i); });
    for (const x of xs) { index.set(`${x},${y}`, felder.length); felder.push({ x, y }); }
  });
  const nachbarn = felder.map(({ x, y }) => [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].flatMap(([a, b]) => { const i = index.get(`${a},${b}`); return i === undefined ? [] : [i]; }));
  return { felder, nachbarn, index };
}
const BRETT = baue();
export const FELDER: readonly Feld[] = BRETT.felder;
export const NACHBARN: readonly (readonly number[])[] = BRETT.nachbarn;
export const feldBei = (x: number, y: number): number => BRETT.index.get(`${x},${y}`) ?? -1;
export const ZIEL = feldBei(8, HOEHE - 1);
export const AUSGANG = HAUS_X.map((x) => feldBei(x, 0));
/** Sperrsteine zu Beginn: auf den elf markierten Feldern des Vorbild-Bretts (spiegelgleich). */
export const SPERREN_START = [[8, 12], [8, 10], [8, 9], [8, 8], [6, 6], [10, 6], [0, 2], [4, 2], [8, 2], [12, 2], [16, 2]].map(([x, y]) => feldBei(x!, y!));
/** In der untersten Reihe und auf dem Ziel darf kein Sperrstein stehen. */
export const sperrbar = (f: number): boolean => FELDER[f]!.y > 0 && f !== ZIEL;

/** Position einer Figur: -1 = im Haus, sonst Feldnummer. */
export type Ereignis =
  | { art: 'start' }
  | { art: 'wurf'; augen: number }
  | { art: 'aussetzen'; augen: number }
  | { art: 'zug'; von: number; nach: number; geschlagen: number | null; sperre: boolean }
  | { art: 'sperre'; feld: number }
  | { art: 'ziel'; von: number };
export interface S {
  n: number;
  /** Haus (0–3) je Spieler */
  haus: number[];
  /** je Spieler die Felder seiner Figuren (-1 = im Haus) */
  fig: number[][];
  /** Felder mit Sperrsteinen, aufsteigend */
  sperren: number[];
  aktiv: number;
  phase: 'wurf' | 'zug' | 'sperre' | 'ende';
  augen: number;
  sieger: number | null;
  /** was zuletzt geschah und wer es tat (für Anzeige und Ton) */
  letzte: Ereignis;
  wer: number;
  /** gezählte Würfe (für Anzeige und Prüfungen) */
  wuerfe: number;
}
export type Z = { t: 'wurf'; augen: number } | { t: 'zug'; von: number; nach: number } | { t: 'sperre'; feld: number };

/** Wer steht auf Feld f? [Spieler, Figur] oder null. */
export function figurAuf(s: S, f: number): [number, number] | null {
  for (let p = 0; p < s.n; p++) { const k = s.fig[p]!.indexOf(f); if (k >= 0) return [p, k]; }
  return null;
}

/** Alle Felder, die von `von` (-1 = Haus des Spielers p) mit genau n Schritten erreichbar sind: Weg ohne doppeltes Feld (kein Zurück),
 *  Sperrsteine nur als letztes Feld, nie auf eine eigene Figur. Liefert je Ziel einen Weg (für die Anzeige). */
export function wege(s: S, p: number, von: number, n: number): Map<number, number[]> {
  const aus = new Map<number, number[]>();
  if (n < 1) return aus;
  const sperre = new Set(s.sperren), eigene = new Set(s.fig[p]!.filter((f) => f >= 0));
  const weg: number[] = [];
  const besucht = new Set<number>();
  const geh = (f: number, rest: number) => {
    weg.push(f); besucht.add(f);
    if (rest === 0) { if (!eigene.has(f) && !aus.has(f)) aus.set(f, weg.slice()); }
    else if (!sperre.has(f)) for (const m of NACHBARN[f]!) if (!besucht.has(m)) geh(m, rest - 1);
    weg.pop(); besucht.delete(f);
  };
  if (von < 0) geh(AUSGANG[s.haus[p]!]!, n - 1);
  else { besucht.add(von); for (const m of NACHBARN[von]!) geh(m, n - 1); }
  return aus;
}

/** Erlaubte Züge des aktiven Spielers mit den aktuellen Augen (Figuren im Haus zählen einmal, als von = -1). */
export function zugListe(s: S): { von: number; nach: number }[] {
  if (s.phase !== 'zug') return [];
  const p = s.aktiv, aus: { von: number; nach: number }[] = [];
  for (const von of new Set(s.fig[p]!)) for (const nach of wege(s, p, von, s.augen).keys()) aus.push({ von, nach });
  return aus;
}
/** Freie Felder für einen Sperrstein */
export const freieFelder = (s: S): number[] => FELDER.flatMap((_, f) => (sperrbar(f) && !s.sperren.includes(f) && !figurAuf(s, f) ? [f] : []));

function weiter(s: S) { s.aktiv = (s.aktiv + 1) % s.n; s.phase = 'wurf'; }

export const regeln: Regeln<S, Z> = {
  id: 'sperrsteine', version: 1,
  start(spieler, optionen) {
    const n = Math.max(2, Math.min(MAX_SPIELER, Math.round(spieler)));
    const beginner = Math.max(0, Math.min(n - 1, Math.round(Number(optionen?.beginner ?? 0)) || 0));
    const frei = Math.max(0, Math.min(3, Math.round(Number(optionen?.frei ?? 3)) || 0));
    return { n, haus: haeuser(n, frei), fig: Array.from({ length: n }, () => Array<number>(FIGUREN).fill(-1)), sperren: SPERREN_START.slice().sort((a, b) => a - b),
      aktiv: beginner, phase: 'wurf', augen: 0, sieger: null, letzte: { art: 'start' }, wer: beginner, wuerfe: 0 };
  },
  amZug: (s) => s.aktiv,
  erlaubt(s, z) {
    if (!z || typeof z !== 'object') return false;
    switch (z.t) {
      case 'wurf': return s.phase === 'wurf' && Number.isInteger(z.augen) && z.augen >= 1 && z.augen <= 6;
      case 'zug': return s.phase === 'zug' && Number.isInteger(z.von) && Number.isInteger(z.nach) && (z.von === -1 || (z.von >= 0 && z.von < FELDER.length))
        && s.fig[s.aktiv]!.includes(z.von) && wege(s, s.aktiv, z.von, s.augen).has(z.nach);
      case 'sperre': return s.phase === 'sperre' && Number.isInteger(z.feld) && z.feld >= 0 && z.feld < FELDER.length && sperrbar(z.feld) && !s.sperren.includes(z.feld) && !figurAuf(s, z.feld);
      default: return false;
    }
  },
  ziehe(alt, z) {
    if (!this.erlaubt(alt, z)) throw new Error(`Zug nicht erlaubt: ${JSON.stringify(z)}`);
    const s: S = { ...alt, haus: alt.haus.slice(), fig: alt.fig.map((f) => f.slice()), sperren: alt.sperren.slice() };
    const p = s.aktiv;
    s.wer = p;
    switch (z.t) {
      case 'wurf':
        s.augen = z.augen; s.wuerfe++; s.phase = 'zug';
        if (zugListe(s).length) s.letzte = { art: 'wurf', augen: z.augen };
        else { s.letzte = { art: 'aussetzen', augen: z.augen }; weiter(s); }
        break;
      case 'zug': {
        const k = s.fig[p]!.indexOf(z.von);
        const getroffen = figurAuf(s, z.nach);
        let geschlagen: number | null = null;
        if (getroffen) { s.fig[getroffen[0]]![getroffen[1]] = -1; geschlagen = getroffen[0]; }
        s.fig[p]![k] = z.nach;
        const i = s.sperren.indexOf(z.nach), sperre = i >= 0;
        if (sperre) s.sperren.splice(i, 1);
        if (z.nach === ZIEL) { s.phase = 'ende'; s.sieger = p; s.letzte = { art: 'ziel', von: z.von }; }
        else {
          s.letzte = { art: 'zug', von: z.von, nach: z.nach, geschlagen, sperre };
          if (sperre) s.phase = 'sperre'; else weiter(s);
        }
        break;
      }
      case 'sperre':
        s.sperren.push(z.feld); s.sperren.sort((a, b) => a - b);
        s.letzte = { art: 'sperre', feld: z.feld };
        weiter(s);
        break;
    }
    return s;
  },
  ende(s): Ende { return s.phase === 'ende' && s.sieger !== null ? { sieger: [s.sieger], grund: 'ziel' } : null; },
  zuege(s) {
    if (s.phase === 'wurf') return [1, 2, 3, 4, 5, 6].map((augen) => ({ t: 'wurf', augen }));
    if (s.phase === 'zug') return zugListe(s).map(({ von, nach }) => ({ t: 'zug', von, nach }));
    if (s.phase === 'sperre') return freieFelder(s).map((feld) => ({ t: 'sperre', feld }));
    return [];
  },
  // Online (netz/partie.ts): Der Wurf ist ein Zug mit Zufall. Die Augen kommen aus dem gemeinsamen Strom aller Geräte (Commit-Reveal),
  // was der Würfelnde schickt, zählt nicht. Offline würfelt das Gerät selbst (partie.svelte.ts), die Regeln bleiben dieselben.
  zufall: (_s, z) => z.t === 'wurf',
  mitZufall: (_s, z, strom) => (z.t === 'wurf' ? { t: 'wurf', augen: strom.wuerfel() } : z),
};
