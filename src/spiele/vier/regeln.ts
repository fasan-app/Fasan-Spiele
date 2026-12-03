// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vier in einer Reihe: 7 Spalten, 6 Reihen, wer zuerst vier eigene Steine waagerecht, senkrecht oder schräg
// verbindet, gewinnt. Zug = Spaltennummer. MPL-2.0
import type { Regeln } from '../../kern/regeln';

export const SPALTEN = 7, REIHEN = 6;
export interface VierZustand {
  /// felder[spalte][reihe], Reihe 0 unten; -1 = leer, sonst Spielernummer
  felder: number[][];
  amZug: number;
  zuege: number;
  sieger: number | null;
  linie: [number, number][] | null;
}

function vierer(f: number[][], c: number, r: number): [number, number][] | null {
  const p = f[c]![r]!;
  for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) {
    const linie: [number, number][] = [[c, r]];
    for (const s of [1, -1]) {
      let x = c + dc * s, y = r + dr * s;
      while (x >= 0 && x < SPALTEN && y >= 0 && y < REIHEN && f[x]![y] === p) { linie.push([x, y]); x += dc * s; y += dr * s; }
    }
    if (linie.length >= 4) return linie;
  }
  return null;
}

export const vierRegeln: Regeln<VierZustand, number> = {
  id: 'vier',
  version: 1,
  start: () => ({ felder: Array.from({ length: SPALTEN }, () => Array(REIHEN).fill(-1)), amZug: 0, zuege: 0, sieger: null, linie: null }),
  amZug: (s) => s.amZug,
  erlaubt: (s, z) => s.sieger === null && Number.isInteger(z) && z >= 0 && z < SPALTEN && s.felder[z]![REIHEN - 1] === -1,
  ziehe(s, z) {
    const felder = s.felder.map((c) => c.slice());
    const r = felder[z]!.indexOf(-1);
    felder[z]![r] = s.amZug;
    const linie = vierer(felder, z, r);
    return { felder, amZug: 1 - s.amZug, zuege: s.zuege + 1, sieger: linie ? s.amZug : null, linie };
  },
  ende: (s) => (s.sieger !== null ? { sieger: [s.sieger], grund: 'vier' } : s.zuege === SPALTEN * REIHEN ? { sieger: [], grund: 'voll' } : null),
  zuege: (s) => (s.sieger !== null ? [] : [...Array(SPALTEN).keys()].filter((c) => s.felder[c]![REIHEN - 1] === -1)),
};
