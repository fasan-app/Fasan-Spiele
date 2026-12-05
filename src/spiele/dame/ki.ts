// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Computergegner für Dame in 5 Stufen über die gemeinsame Suche (kern/suche). Er sieht nur das Brett.
// Bewertung: Steine (Mann 100, Dame 320), Vorrücken der Männer, Grundreihe halten, Mitte, Randsteine sind sicher; bei Schlagzwang
// rechnet die Ruhesuche die Schlagfolge zu Ende. MPL-2.0
import { besterZug, type SuchOptionen } from '../../kern/suche';
import type { Strom } from '../../kern/zufall';
import { dameRegeln, besitzer, istDame, muss, reihe, spalte, FELDER, type DameZug, type DameZustand } from './regeln';

export function bewerte(s: DameZustand, p: number): number {
  let w = 0;
  for (let f = 0; f < FELDER; f++) {
    const v = s.brett[f]!;
    if (v < 0) continue;
    const o = besitzer(v), r = reihe(f), c = spalte(f), vz = o === p ? 1 : -1;
    const mitte = 3 - Math.abs(c - 3.5) + 0.5 - Math.abs(r - 3.5) * 0.3 + 0.5;
    let x: number;
    if (istDame(v)) x = 320 + mitte * 3;
    else {
      const vor = o === 0 ? 7 - r : r;
      x = 100 + vor * 4 + mitte * 2 + (vor === 0 ? 6 : 0) + (c === 0 || c === 7 ? 2 : 0);
    }
    w += vz * x;
  }
  return w;
}

const opt: SuchOptionen<DameZustand, DameZug> = {
  bewerte,
  unruhig: muss,
  ordnung: (_s, z) => z.pfad.length,
};

export function waehle(s: DameZustand, stufe: number, strom: Strom, extra?: Partial<SuchOptionen<DameZustand, DameZug>>): DameZug {
  return besterZug(dameRegeln, s, stufe, strom, { ...opt, ...extra });
}
