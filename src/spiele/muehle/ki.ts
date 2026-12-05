// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Computergegner für Mühle in 5 Stufen über die gemeinsame Suche (kern/suche). Er sieht nur das Brett.
// Bewertung: Steine (Brett plus Hand), geschlossene und offene Mühlen (zwei eigene plus frei), Beweglichkeit in der Zugphase,
// Kreuzungspunkte mit vier Nachbarn in der Setzphase (die Mitte ist beweglicher als die Ecken). MPL-2.0
import { besterZug, type SuchOptionen } from '../../kern/suche';
import type { Strom } from '../../kern/zufall';
import { MUEHLEN, NACHBARN, anzahl, muehleRegeln, springt, type MuehleZug, type MuehleZustand } from './regeln';

export function bewerte(s: MuehleZustand, p: number): number {
  const q = 1 - p, b = s.brett;
  let w = (anzahl(b, p) + s.hand[p as 0 | 1] - anzahl(b, q) - s.hand[q as 0 | 1]) * 100;
  for (const m of MUEHLEN) {
    let a = 0, c = 0;
    for (const x of m) { if (b[x] === p) a++; else if (b[x] === q) c++; }
    if (a === 3) w += 12; else if (c === 3) w -= 12;
    else if (a === 2 && c === 0) w += 9; else if (c === 2 && a === 0) w -= 9;
  }
  const setzen = s.hand[0] + s.hand[1] > 0;
  for (let i = 0; i < 24; i++) {
    const v = b[i]!;
    if (v < 0) continue;
    const s1 = v === p ? 1 : -1;
    if (setzen) w += s1 * (NACHBARN[i]!.length - 2) * 2;
    else if (!springt(s, v)) w += s1 * NACHBARN[i]!.filter((n) => b[n]! < 0).length * 3;
  }
  return w;
}

const opt: SuchOptionen<MuehleZustand, MuehleZug> = {
  bewerte,
  ordnung: (_s, z) => (z.schlag !== null ? 10 : 0),
};

export function waehle(s: MuehleZustand, stufe: number, strom: Strom, extra?: Partial<SuchOptionen<MuehleZustand, MuehleZug>>): MuehleZug {
  return besterZug(muehleRegeln, s, stufe, strom, { ...opt, ...extra });
}
