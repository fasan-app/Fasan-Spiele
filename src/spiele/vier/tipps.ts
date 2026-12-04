// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Trainer für Vier in einer Reihe: kurze, zur Lage passende Hinweise (rein, getestet). Reihenfolge nach Dringlichkeit:
// selbst gewinnen, Niederlage abwenden, keine Falle bauen, Doppeldrohung nutzen, sonst eine Grundregel. Spalten für Menschen 1–7. MPL-2.0
import { t } from '../../texte';
import { vierRegeln, SPALTEN, type VierZustand } from './regeln';

export interface Tipp { art: 'gewinn' | 'abwehr' | 'falle' | 'doppel' | 'regel'; spalte: number | null; text: string }

const gewinntMit = (z: VierZustand, s: number): boolean => {
  if (!vierRegeln.erlaubt(z, s)) return false;
  const n = vierRegeln.ziehe(z, s);
  return n.sieger === z.amZug;
};
/** Spalten, in denen der Spieler am Zug sofort gewinnen würde. */
export const siegSpalten = (z: VierZustand): number[] => [...Array(SPALTEN).keys()].filter((s) => gewinntMit(z, s));
/** Dieselbe Frage für den Gegner (als ob er am Zug wäre). */
const gegnerSieg = (z: VierZustand): number[] => siegSpalten({ ...z, amZug: 1 - z.amZug });

export function tipp(z: VierZustand): Tipp {
  if (vierRegeln.ende(z)) return { art: 'regel', spalte: null, text: t('vier.tipp.vorbei') };
  const sieg = siegSpalten(z);
  if (sieg.length) return { art: 'gewinn', spalte: sieg[0]!, text: t('vier.tipp.gewinn', sieg[0]! + 1) };
  const droht = gegnerSieg(z);
  if (droht.length >= 2) return { art: 'abwehr', spalte: droht[0]!, text: t('vier.tipp.doppeltDroht', droht.map((s) => s + 1).join(` ${t('allg.und')} `)) };
  if (droht.length === 1) return { art: 'abwehr', spalte: droht[0]!, text: t('vier.tipp.blocke', droht[0]! + 1) };
  const erlaubt = vierRegeln.zuege(z);
  // Fallen: Spalten, nach denen der Gegner direkt darüber gewinnt
  const fallen = erlaubt.filter((s) => siegSpalten(vierRegeln.ziehe(z, s)).includes(s));
  // Doppeldrohung: ein Zug, nach dem man selbst zwei Siegfelder hat
  for (const s of erlaubt) {
    if (fallen.includes(s)) continue;
    const n = vierRegeln.ziehe(z, s);
    if (siegSpalten({ ...n, amZug: z.amZug }).length >= 2) return { art: 'doppel', spalte: s, text: t('vier.tipp.doppel', s + 1) };
  }
  if (fallen.length) return { art: 'falle', spalte: fallen[0]!, text: t('vier.tipp.falle', fallen.map((s) => s + 1).join(', ')) };
  const mitte = Math.floor(SPALTEN / 2);
  if (z.zuege < 6 && vierRegeln.erlaubt(z, mitte)) return { art: 'regel', spalte: mitte, text: t('vier.tipp.mitte') };
  return { art: 'regel', spalte: null, text: t('vier.tipp.regel') };
}
