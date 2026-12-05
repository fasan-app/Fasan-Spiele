// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Testspiel „Würfelrennen“ (nur für Tests): 2–6 Spieler, wer dran ist, würfelt oder setzt aus. Wer zuerst
// 15 Felder weit ist, gewinnt. Prüft Züge mit Zufall nach dem Vertrag (zufall/mitZufall). MPL-2.0
import type { Regeln } from '../../src/kern/regeln';

export interface RennenZustand { pos: number[]; amZug: number; sieger: number | null; zuege: number }
export type RennenZug = { t: 'wuerfeln'; augen: number } | { t: 'aussetzen' };
export const ZIEL = 15;

export const rennenRegeln: Regeln<RennenZustand, RennenZug> = {
  id: 'testrennen',
  version: 1,
  start: (n) => ({ pos: Array(n).fill(0), amZug: 0, sieger: null, zuege: 0 }),
  amZug: (s) => s.amZug,
  erlaubt: (s, z) => s.sieger === null && (z.t === 'aussetzen' || (z.t === 'wuerfeln' && Number.isInteger(z.augen) && z.augen >= 0 && z.augen <= 6)),
  ziehe(s, z) {
    const pos = s.pos.slice();
    if (z.t === 'wuerfeln') pos[s.amZug] = pos[s.amZug]! + z.augen;
    const sieger = pos[s.amZug]! >= ZIEL ? s.amZug : null;
    return { pos, amZug: (s.amZug + 1) % pos.length, sieger, zuege: s.zuege + 1 };
  },
  ende: (s) => (s.sieger !== null ? { sieger: [s.sieger], grund: 'ziel' } : null),
  zuege: (s) => (s.sieger !== null ? [] : [{ t: 'wuerfeln', augen: 0 }, { t: 'aussetzen' }]),
  zufall: (_s, z) => z.t === 'wuerfeln',
  mitZufall: (_s, z, strom) => (z.t === 'wuerfeln' ? { t: 'wuerfeln', augen: strom.wuerfel() } : z),
};
