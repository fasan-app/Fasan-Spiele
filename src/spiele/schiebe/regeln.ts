// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Schiebepuzzle (15er): Steine in die Lücke schieben, bis 1–15 der Reihe nach liegen. Gemischt wird durch erlaubte
// Züge vom gelösten Brett aus – darum immer lösbar. Ein Tipp auf einen Stein in Reihe oder Spalte der Lücke schiebt alle bis dorthin. MPL-2.0
import type { Strom } from '../../kern/zufall';

export interface Schiebe { n: number; feld: number[]; zuege: number } // 0 = Lücke

const geordnet = (N: number) => [...Array(N * N - 1).keys()].map((i) => i + 1).concat(0);

export function tippe(s: Schiebe, i: number): Schiebe | null {
  const N = s.n, l = s.feld.indexOf(0);
  const lx = l % N, ly = Math.floor(l / N), x = i % N, y = Math.floor(i / N);
  if (i === l || (lx !== x && ly !== y)) return null;
  const feld = s.feld.slice();
  const schritt = lx === x ? (y > ly ? N : -N) : (x > lx ? 1 : -1);
  let p = l;
  while (p !== i) { feld[p] = feld[p + schritt]!; p += schritt; }
  feld[i] = 0;
  return { n: N, feld, zuege: s.zuege + 1 };
}

export function neu(strom: Strom, N = 4, schritte = N * N * 14): Schiebe {
  let s: Schiebe = { n: N, feld: geordnet(N), zuege: 0 };
  let vorher = -1;
  for (let k = 0; k < schritte; k++) {
    const l = s.feld.indexOf(0);
    const kand = [l - N, l + N, l % N ? l - 1 : -1, l % N < N - 1 ? l + 1 : -1].filter((i) => i >= 0 && i < N * N && i !== vorher);
    const i = kand[strom.zahl(kand.length)]!;
    vorher = l;
    s = tippe(s, i)!;
  }
  return geloest(s) ? neu(strom, N, schritte) : { n: N, feld: s.feld, zuege: 0 };
}
export const geloest = (s: Schiebe) => { const g = geordnet(s.n); return s.feld.every((v, i) => v === g[i]); };
