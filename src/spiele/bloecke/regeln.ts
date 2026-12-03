// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Farbblöcke abräumen: Gruppen ab zwei gleichfarbigen, zusammenhängenden Blöcken antippen; sie verschwinden, darüber
// liegende fallen nach unten, leere Spalten rücken zusammen. Punkte (n−2)², leeres Brett +1000. Ende, wenn keine Gruppe mehr da ist. MPL-2.0
import type { Strom } from '../../kern/zufall';

export interface Bloecke { b: number; h: number; spalten: number[][]; punkte: number } // spalten[x][0] = unten; -1 gibt es nicht

export function neu(st: Strom, b = 10, h = 12, farben = 4): Bloecke {
  return { b, h, spalten: Array.from({ length: b }, () => Array.from({ length: h }, () => st.zahl(farben))), punkte: 0 };
}
export function gruppe(s: Bloecke, x: number, y: number): [number, number][] {
  const f = s.spalten[x]?.[y];
  if (f === undefined) return [];
  const gesehen = new Set([`${x},${y}`]), stapel: [number, number][] = [[x, y]], aus: [number, number][] = [];
  while (stapel.length) {
    const [a, c] = stapel.pop()!;
    aus.push([a, c]);
    for (const [na, nc] of [[a + 1, c], [a - 1, c], [a, c + 1], [a, c - 1]] as [number, number][])
      if (s.spalten[na]?.[nc] === f && !gesehen.has(`${na},${nc}`)) { gesehen.add(`${na},${nc}`); stapel.push([na, nc]); }
  }
  return aus;
}
export function tippe(s: Bloecke, x: number, y: number): Bloecke | null {
  const g = gruppe(s, x, y);
  if (g.length < 2) return null;
  const weg = new Set(g.map(([a, c]) => `${a},${c}`));
  const spalten = s.spalten.map((sp, a) => sp.filter((_, c) => !weg.has(`${a},${c}`))).filter((sp) => sp.length);
  const leer = spalten.length === 0;
  return { ...s, spalten, punkte: s.punkte + (g.length - 2) ** 2 + (leer ? 1000 : 0) };
}
export const vorbei = (s: Bloecke) => !s.spalten.some((sp, x) => sp.some((_, y) => gruppe(s, x, y).length >= 2));
export const rest = (s: Bloecke) => s.spalten.reduce((a, sp) => a + sp.length, 0);
