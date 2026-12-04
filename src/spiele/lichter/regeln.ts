// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Lichter-Puzzle: 5×5 Lampen; Antippen schaltet die Lampe und ihre vier Nachbarn um. Ziel: alle aus.
// Aufgaben entstehen aus dem gelösten Brett durch zufälliges Drücken – darum ist jede Aufgabe lösbar. MPL-2.0
import type { Strom } from '../../kern/zufall';

export interface Lichter { n: number; an: boolean[]; zuege: number; loesung: number[] }

export function druecke(an: boolean[], i: number, N = Math.round(Math.sqrt(an.length))): boolean[] {
  const r = Math.floor(i / N), c = i % N, neu = an.slice();
  for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const y = r + dr, x = c + dc;
    if (y >= 0 && y < N && x >= 0 && x < N) neu[y * N + x] = !neu[y * N + x];
  }
  return neu;
}

/// n: Kantenlänge 3–7, schwere: Anzahl zufälliger Drücke ab dem gelösten Brett.
export function neu(strom: Strom, schwere = 8, N = 5): Lichter {
  for (;;) {
    const felder = new Set<number>();
    while (felder.size < Math.min(schwere, N * N)) felder.add(strom.zahl(N * N));
    let an: boolean[] = Array(N * N).fill(false);
    for (const i of felder) an = druecke(an, i);
    if (an.some(Boolean)) return { n: N, an, zuege: 0, loesung: [...felder] };
  }
}
export const geloest = (s: Lichter) => s.an.every((x) => !x);
