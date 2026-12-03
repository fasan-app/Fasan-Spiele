// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Schlange: wächst mit jedem Apfel; Wand oder eigener Körper beendet das Spiel. Richtungswechsel um 180° wird
// ignoriert. Äpfel kommen aus Samen + Zähler (nachrechenbar). MPL-2.0
import { Strom } from '../../kern/zufall';
import { summe } from '../../kern/hash';

export type Richtung = 0 | 1 | 2 | 3; // hoch, rechts, runter, links
export const SCHRITT: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export interface Schlange { b: number; h: number; koerper: [number, number][]; richtung: Richtung; apfel: [number, number]; punkte: number; ende: boolean; samen: string; n: number }

function apfel(s: Schlange): Schlange {
  const belegt = new Set(s.koerper.map(([x, y]) => y * s.b + x));
  const frei = [...Array(s.b * s.h).keys()].filter((i) => !belegt.has(i));
  if (!frei.length) return { ...s, ende: true };
  const i = frei[Strom.ausText(summe([s.samen, s.n])).zahl(frei.length)]!;
  return { ...s, apfel: [i % s.b, Math.floor(i / s.b)], n: s.n + 1 };
}

export function start(samen: string, b = 17, h = 17): Schlange {
  const m = Math.floor(h / 2);
  return apfel({ b, h, koerper: [[4, m], [3, m], [2, m]], richtung: 1, apfel: [0, 0], punkte: 0, ende: false, samen, n: 0 });
}

export function schritt(s: Schlange, wunsch?: Richtung): Schlange {
  if (s.ende) return s;
  const richtung = wunsch !== undefined && (wunsch + 2) % 4 !== s.richtung ? wunsch : s.richtung;
  const [dx, dy] = SCHRITT[richtung]!;
  const [kx, ky] = s.koerper[0]!;
  const kopf: [number, number] = [kx + dx, ky + dy];
  const isst = kopf[0] === s.apfel[0] && kopf[1] === s.apfel[1];
  const rumpf = isst ? s.koerper : s.koerper.slice(0, -1);
  if (kopf[0] < 0 || kopf[1] < 0 || kopf[0] >= s.b || kopf[1] >= s.h || rumpf.some(([x, y]) => x === kopf[0] && y === kopf[1]))
    return { ...s, richtung, ende: true };
  const t = { ...s, richtung, koerper: [kopf, ...rumpf] as [number, number][] };
  return isst ? apfel({ ...t, punkte: s.punkte + 1 }) : t;
}
/// Takt in ms: schneller mit der Länge, nicht unter 70 ms.
export const takt = (s: Schlange) => Math.max(70, 160 - s.punkte * 3);
