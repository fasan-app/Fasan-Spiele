// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Mühle (gemeinfrei, seit der Antike gespielt). Regeln geprüft am 05.12.2026 (nur gelesen) an
// de.wikipedia.org/wiki/Mühle_(Spiel) und den Regeln von brettspielnetz.de (spielregeln/muehle.php, nach den Turnierregeln):
// - 24 Punkte, je 9 Steine. Setzphase: abwechselnd einen Stein auf einen freien Punkt setzen.
// - Zugphase: einen eigenen Stein auf einen angrenzenden freien Punkt ziehen.
// - Springen: Wer nur noch drei Steine hat, darf mit einem Stein auf jeden freien Punkt springen (gilt nur für diesen Spieler).
// - Mühle = drei eigene Steine auf einer Linie. Wer eine schließt, nimmt einen gegnerischen Stein, der in keiner Mühle steht.
//   Stehen alle gegnerischen Steine in Mühlen, darf einer davon genommen werden (Turnierregel seit 2010). Schließt ein Zug zwei
//   Mühlen zugleich, wird trotzdem nur ein Stein genommen.
// - Verloren hat, wer weniger als drei Steine hat (auf dem Brett plus noch zu setzen) oder nicht ziehen kann.
// - Remis (Turnierregel): dieselbe Stellung zum dritten Mal mit demselben Spieler am Zug, oder 50 Züge je Spieler (100 Halbzüge)
//   in der Zugphase ohne geschlossene Mühle. Remis durch Einigung gibt es hier nicht (Aufgeben ja).
// Ein Zug ist vollständig: Setzen oder Ziehen und, falls eine Mühle entsteht, der Stein, der genommen wird. So bleibt jede Partie
// eine Folge einfacher Züge (Zugkette, Laden = Nachrechnen). MPL-2.0
import type { Ende, Regeln } from '../../kern/regeln';

/** Lage der Punkte im 7×7-Raster: außen 0–7, Mitte 8–15, innen 16–23, je Ring im Uhrzeigersinn ab der Ecke oben links. */
export const PUNKTE: [number, number][] = [0, 1, 2].flatMap((ring) => {
  const a = ring, b = 3, c = 6 - ring;
  return [[a, a], [b, a], [c, a], [c, b], [c, c], [b, c], [a, c], [a, b]] as [number, number][];
});
export const NACHBARN: number[][] = PUNKTE.map((_, i) => {
  const ring = Math.floor(i / 8), k = i % 8, n = [ring * 8 + ((k + 1) % 8), ring * 8 + ((k + 7) % 8)];
  if (k % 2 === 1) { if (ring > 0) n.push(i - 8); if (ring < 2) n.push(i + 8); }
  return n;
});
export const MUEHLEN: [number, number, number][] = [
  ...[0, 8, 16].flatMap((o) => [[o, o + 1, o + 2], [o + 2, o + 3, o + 4], [o + 4, o + 5, o + 6], [o + 6, o + 7, o]] as [number, number, number][]),
  [1, 9, 17], [3, 11, 19], [5, 13, 21], [7, 15, 23],
];
export const MUEHLEN_JE_PUNKT: [number, number, number][][] = PUNKTE.map((_, i) => MUEHLEN.filter((m) => m.includes(i)));
export const STEINE = 9;
export const OHNE_MUEHLE_REMIS = 100; // Halbzüge in der Zugphase

export interface MuehleZug { von: number | null; nach: number; schlag: number | null }
export interface MuehleZustand {
  /** -1 leer, sonst Spieler 0/1 */
  brett: number[];
  /** noch zu setzende Steine je Spieler */
  hand: [number, number];
  amZug: number;
  /** Halbzüge in der Zugphase seit der letzten Mühle */
  ohneMuehle: number;
  /** Stellungen seit dem letzten unumkehrbaren Zug (Setzen oder Schlagen), für die Wiederholung */
  verlauf: string[];
  letzter: MuehleZug | null;
  ende: Ende;
}

export const anzahl = (b: number[], p: number) => b.reduce((n, v) => n + (v === p ? 1 : 0), 0);
export const inMuehle = (b: number[], i: number) => b[i]! >= 0 && MUEHLEN_JE_PUNKT[i]!.some((m) => m.every((x) => b[x] === b[i]));
/** Darf p springen? (keine Steine mehr in der Hand und genau drei auf dem Brett) */
export const springt = (s: Pick<MuehleZustand, 'brett' | 'hand'>, p: number) => s.hand[p as 0 | 1] === 0 && anzahl(s.brett, p) === 3;
const schluessel = (b: number[], p: number) => b.map((v) => (v < 0 ? '.' : v)).join('') + p;

/** Ziele ohne Schlag: [von, nach] (von = null beim Setzen). */
function grundzuege(s: Pick<MuehleZustand, 'brett' | 'hand'>, p: number): [number | null, number][] {
  const b = s.brett, frei = b.flatMap((v, i) => (v < 0 ? [i] : []));
  if (s.hand[p as 0 | 1] > 0) return frei.map((n) => [null, n]);
  const aus: [number, number][] = [];
  const spr = springt(s, p);
  for (let i = 0; i < 24; i++) if (b[i] === p) for (const n of spr ? frei : NACHBARN[i]!) if (b[n]! < 0) aus.push([i, n]);
  return aus;
}
const kannZiehen = (s: Pick<MuehleZustand, 'brett' | 'hand'>, p: number) => grundzuege(s, p).length > 0;

/** Steine des Gegners, die nach einer Mühle genommen werden dürfen. */
export function schlagbar(b: number[], gegner: number): number[] {
  const alle = b.flatMap((v, i) => (v === gegner ? [i] : []));
  const frei = alle.filter((i) => !inMuehle(b, i));
  return frei.length ? frei : alle;
}

/** Brett nach dem Setzen/Ziehen, aber vor dem Schlag; dazu, ob eine Mühle entstand. */
export function vorSchlag(b: number[], p: number, von: number | null, nach: number): { brett: number[]; muehle: boolean } {
  const n = b.slice();
  if (von !== null) n[von] = -1;
  n[nach] = p;
  return { brett: n, muehle: MUEHLEN_JE_PUNKT[nach]!.some((m) => m.every((x) => n[x] === p)) };
}

function zuegeVon(s: MuehleZustand): MuehleZug[] {
  if (s.ende) return [];
  const p = s.amZug, aus: MuehleZug[] = [];
  for (const [von, nach] of grundzuege(s, p)) {
    const { brett, muehle } = vorSchlag(s.brett, p, von, nach);
    if (!muehle) aus.push({ von, nach, schlag: null });
    else for (const x of schlagbar(brett, 1 - p)) aus.push({ von, nach, schlag: x });
  }
  return aus;
}

const gleich = (a: MuehleZug, b: MuehleZug) => a.von === b.von && a.nach === b.nach && a.schlag === b.schlag;
const istZug = (z: unknown): z is MuehleZug => {
  const o = z as MuehleZug;
  const punkt = (x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 24;
  return !!o && typeof o === 'object' && (o.von === null || punkt(o.von)) && punkt(o.nach) && (o.schlag === null || punkt(o.schlag));
};

export const muehleRegeln: Regeln<MuehleZustand, MuehleZug> = {
  id: 'muehle',
  version: 1,
  start: (_spieler, optionen) => {
    const b = Array(24).fill(-1) as number[];
    return { brett: b, hand: [STEINE, STEINE], amZug: Number(optionen?.beginner ?? 0) === 1 ? 1 : 0, ohneMuehle: 0, verlauf: [], letzter: null, ende: null };
  },
  amZug: (s) => s.amZug,
  erlaubt: (s, z) => istZug(z) && zuegeVon(s).some((x) => gleich(x, z)),
  zuege: zuegeVon,
  ziehe(s, z) {
    const p = s.amZug, q = 1 - p;
    const { brett, muehle } = vorSchlag(s.brett, p, z.von, z.nach);
    if (muehle && z.schlag !== null) brett[z.schlag] = -1;
    const hand: [number, number] = [s.hand[0], s.hand[1]];
    if (z.von === null) hand[p as 0 | 1]--;
    const zugphase = z.von !== null;
    const ohneMuehle = muehle ? 0 : zugphase ? s.ohneMuehle + 1 : 0;
    const k = schluessel(brett, q);
    const verlauf = muehle || !zugphase ? [k] : [...s.verlauf, k];
    const n: MuehleZustand = { brett, hand, amZug: q, ohneMuehle, verlauf, letzter: z, ende: null };
    if (hand[q as 0 | 1] + anzahl(brett, q) < 3) n.ende = { sieger: [p], grund: 'steine' };
    else if (!kannZiehen(n, q)) n.ende = { sieger: [p], grund: 'blockiert' };
    else if (verlauf.filter((x) => x === k).length >= 3) n.ende = { sieger: [], grund: 'wiederholung' };
    else if (ohneMuehle >= OHNE_MUEHLE_REMIS) n.ende = { sieger: [], grund: 'zuege' };
    return n;
  },
  ende: (s) => s.ende,
};
