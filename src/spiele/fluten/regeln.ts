// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Farben fluten: Die Fläche oben links nimmt die gewählte Farbe an und schluckt angrenzende Felder dieser Farbe.
// Ziel: ganzes Brett in einer Farbe innerhalb der erlaubten Züge. MPL-2.0
import type { Strom } from '../../kern/zufall';

export interface Fluten { n: number; farben: number; feld: number[]; zuege: number; erlaubt: number }

export function neu(st: Strom, n = 14, farben = 6): Fluten {
  const feld = Array.from({ length: n * n }, () => st.zahl(farben));
  return { n, farben, feld, zuege: 0, erlaubt: Math.round(n * farben * 0.3) + 1 };
}
export function flaeche(s: Fluten): Set<number> {
  const f = s.feld[0], drin = new Set<number>([0]), stapel = [0];
  while (stapel.length) {
    const i = stapel.pop()!, x = i % s.n, y = Math.floor(i / s.n);
    for (const j of [x > 0 ? i - 1 : -1, x < s.n - 1 ? i + 1 : -1, y > 0 ? i - s.n : -1, y < s.n - 1 ? i + s.n : -1])
      if (j >= 0 && !drin.has(j) && s.feld[j] === f) { drin.add(j); stapel.push(j); }
  }
  return drin;
}
export function waehle(s: Fluten, farbe: number): Fluten | null {
  if (farbe === s.feld[0] || fertig(s) || verloren(s)) return null;
  const feld = s.feld.slice();
  for (const i of flaeche(s)) feld[i] = farbe;
  return { ...s, feld, zuege: s.zuege + 1 };
}
export const fertig = (s: Fluten) => s.feld.every((v) => v === s.feld[0]);
export const verloren = (s: Fluten) => !fertig(s) && s.zuege >= s.erlaubt;
