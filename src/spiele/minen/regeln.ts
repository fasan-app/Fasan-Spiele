// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Minensuche: Minen werden erst nach dem ersten Aufdecken verteilt, nie auf das Feld und seine Nachbarn (erster Zug
// immer sicher). Leere Felder decken ihre Umgebung mit auf. Markieren mit langem Drücken, Rechtsklick oder Markier-Modus. MPL-2.0
import type { Strom } from '../../kern/zufall';

export interface Minen { b: number; h: number; anzahl: number; mine: boolean[]; offen: boolean[]; markiert: boolean[]; ende: null | 'gewonnen' | 'verloren'; gestartet: boolean }

export const leer = (b: number, h: number, anzahl: number): Minen => ({
  b, h, anzahl, mine: Array(b * h).fill(false), offen: Array(b * h).fill(false), markiert: Array(b * h).fill(false), ende: null, gestartet: false,
});

export function nachbarn(s: Minen, i: number): number[] {
  const x = i % s.b, y = Math.floor(i / s.b), n: number[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && nx < s.b && ny >= 0 && ny < s.h) n.push(ny * s.b + nx);
  }
  return n;
}
export const zahl = (s: Minen, i: number) => nachbarn(s, i).filter((j) => s.mine[j]).length;

function verteile(s: Minen, erst: number, strom: Strom): boolean[] {
  const verboten = new Set([erst, ...nachbarn(s, erst)]);
  const frei = [...Array(s.b * s.h).keys()].filter((i) => !verboten.has(i));
  const mine = Array(s.b * s.h).fill(false);
  for (const i of strom.mische(frei).slice(0, s.anzahl)) mine[i] = true;
  return mine;
}

export function aufdecken(s: Minen, i: number, strom: Strom): Minen {
  if (s.ende || s.offen[i] || s.markiert[i]) return s;
  const mine = s.gestartet ? s.mine : verteile(s, i, strom);
  const t: Minen = { ...s, mine, gestartet: true, offen: s.offen.slice() };
  if (mine[i]) return { ...t, offen: t.offen.map((o, j) => o || mine[j]!), ende: 'verloren' };
  const stapel = [i];
  while (stapel.length) {
    const j = stapel.pop()!;
    if (t.offen[j] || t.markiert[j]) continue;
    t.offen[j] = true;
    if (zahl(t, j) === 0) stapel.push(...nachbarn(t, j));
  }
  const gewonnen = t.offen.every((o, j) => o || mine[j]);
  return { ...t, ende: gewonnen ? 'gewonnen' : null };
}

/// Auf eine offene Zahl tippen, deren Markierungen stimmen: alle übrigen Nachbarn aufdecken (wie in klassischen Fassungen).
export function akkord(s: Minen, i: number, strom: Strom): Minen {
  if (!s.offen[i] || s.ende) return s;
  const n = nachbarn(s, i);
  if (n.filter((j) => s.markiert[j]).length !== zahl(s, i)) return s;
  return n.reduce((t, j) => aufdecken(t, j, strom), s);
}

export function markieren(s: Minen, i: number): Minen {
  if (s.ende || s.offen[i]) return s;
  const markiert = s.markiert.slice();
  markiert[i] = !markiert[i];
  return { ...s, markiert };
}
