// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – 2048: 4×4, Schieben in vier Richtungen, gleiche Zahlen verschmelzen einmal je Zug. Neue Steine kommen aus einem
// Strom mit Samen und Zähler im Zustand – gleiche Züge, gleiche Partie (nachrechenbar, keine versteckte Steuerung). MPL-2.0
import { Strom } from '../../kern/zufall';
import { summe } from '../../kern/hash';

export type Richtung = 'hoch' | 'runter' | 'links' | 'rechts';
export interface Z2048 { feld: number[]; punkte: number; samen: string; n: number; vorbei: boolean; ziel: boolean }

function setze(s: Z2048): Z2048 {
  const leer = s.feld.flatMap((v, i) => (v ? [] : [i]));
  if (!leer.length) return s;
  const st = Strom.ausText(summe([s.samen, s.n]));
  const feld = s.feld.slice();
  feld[leer[st.zahl(leer.length)]!] = st.zahl(10) === 0 ? 4 : 2;
  return { ...s, feld, n: s.n + 1 };
}

export function start(samen: string): Z2048 {
  return setze(setze({ feld: Array(16).fill(0), punkte: 0, samen, n: 0, vorbei: false, ziel: false }));
}

/// Eine Reihe nach links schieben: [2,2,4,0] → [4,4,0,0] (+8 Punkte). Jeder Stein verschmilzt höchstens einmal.
export function reihe(r: number[]): { r: number[]; p: number } {
  const z = r.filter(Boolean), aus: number[] = [];
  let p = 0;
  for (let i = 0; i < z.length; i++) {
    if (z[i] === z[i + 1]) { aus.push(z[i]! * 2); p += z[i]! * 2; i++; } else aus.push(z[i]!);
  }
  while (aus.length < 4) aus.push(0);
  return { r: aus, p };
}

const IDX: Record<Richtung, number[][]> = {
  links: [0, 1, 2, 3].map((y) => [0, 1, 2, 3].map((x) => y * 4 + x)),
  rechts: [0, 1, 2, 3].map((y) => [3, 2, 1, 0].map((x) => y * 4 + x)),
  hoch: [0, 1, 2, 3].map((x) => [0, 1, 2, 3].map((y) => y * 4 + x)),
  runter: [0, 1, 2, 3].map((x) => [3, 2, 1, 0].map((y) => y * 4 + x)),
};

export function schiebe(s: Z2048, ri: Richtung): Z2048 | null {
  if (s.vorbei) return null;
  const feld = s.feld.slice();
  let p = 0;
  for (const linie of IDX[ri]) {
    const e = reihe(linie.map((i) => s.feld[i]!));
    linie.forEach((i, k) => (feld[i] = e.r[k]!));
    p += e.p;
  }
  if (feld.every((v, i) => v === s.feld[i])) return null; // nichts bewegt: kein Zug
  const neu = setze({ ...s, feld, punkte: s.punkte + p });
  const moeglich = (['hoch', 'runter', 'links', 'rechts'] as Richtung[]).some((r) =>
    IDX[r].some((l) => { const v = l.map((i) => neu.feld[i]!); return reihe(v).r.some((x, k) => x !== v[k]); }));
  return { ...neu, vorbei: !moeglich, ziel: s.ziel || neu.feld.some((v) => v >= 2048) };
}
