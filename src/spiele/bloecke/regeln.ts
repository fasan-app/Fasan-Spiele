// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Farbblöcke (Prinzip wie Swell Foop/SameGame, eigene Umsetzung): Gruppen ab zwei gleichfarbigen, zusammenhängenden
// Blöcken antippen; sie verschwinden, darüber liegende fallen nach unten, leere Spalten rücken nach links. Punkte (n−2)²,
// leeres Brett +1000. Ende, wenn keine Gruppe mehr da ist. Jeder Block hat eine feste Kennung, damit er sichtbar fallen kann. MPL-2.0
import type { Strom } from '../../kern/zufall';

export interface Block { f: number; id: number }
export interface Bloecke { b: number; h: number; farben: number; spalten: Block[][]; punkte: number; zuege: number } // spalten[x][0] = unten

export const GROESSEN = { klein: [6, 5], normal: [15, 10], gross: [20, 15] } as const;

export function neu(st: Strom, b = 6, h = 5, farben = 3): Bloecke {
  let id = 0;
  return { b, h, farben, spalten: Array.from({ length: b }, () => Array.from({ length: h }, () => ({ f: st.zahl(farben), id: id++ }))), punkte: 0, zuege: 0 };
}
export function gruppe(s: Bloecke, x: number, y: number): [number, number][] {
  const f = s.spalten[x]?.[y]?.f;
  if (f === undefined) return [];
  const gesehen = new Set([`${x},${y}`]), stapel: [number, number][] = [[x, y]], aus: [number, number][] = [];
  while (stapel.length) {
    const [a, c] = stapel.pop()!;
    aus.push([a, c]);
    for (const [na, nc] of [[a + 1, c], [a - 1, c], [a, c + 1], [a, c - 1]] as [number, number][])
      if (s.spalten[na]?.[nc]?.f === f && !gesehen.has(`${na},${nc}`)) { gesehen.add(`${na},${nc}`); stapel.push([na, nc]); }
  }
  return aus;
}
export const punkteFuer = (n: number) => (n - 2) ** 2;
export function tippe(s: Bloecke, x: number, y: number): Bloecke | null {
  const g = gruppe(s, x, y);
  if (g.length < 2) return null;
  const weg = new Set(g.map(([a, c]) => `${a},${c}`));
  const spalten = s.spalten.map((sp, a) => sp.filter((_, c) => !weg.has(`${a},${c}`))).filter((sp) => sp.length);
  return { ...s, spalten, zuege: s.zuege + 1, punkte: s.punkte + punkteFuer(g.length) + (spalten.length === 0 ? 1000 : 0) };
}
export const vorbei = (s: Bloecke) => !s.spalten.some((sp, x) => sp.some((_, y) => gruppe(s, x, y).length >= 2));
export const rest = (s: Bloecke) => s.spalten.reduce((a, sp) => a + sp.length, 0);
