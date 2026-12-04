// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Trainer für Vier in einer Reihe: kurze, zur Lage passende Hinweise (rein, getestet). Reihenfolge nach Dringlichkeit:
// selbst gewinnen, Niederlage abwenden, keine Falle bauen, Doppeldrohung nutzen, sonst eine Grundregel. Spalten für Menschen 1–7. MPL-2.0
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
  if (vierRegeln.ende(z)) return { art: 'regel', spalte: null, text: 'Die Partie ist vorbei.' };
  const sieg = siegSpalten(z);
  if (sieg.length) return { art: 'gewinn', spalte: sieg[0]!, text: `Du kannst jetzt gewinnen: Spalte ${sieg[0]! + 1}.` };
  const droht = gegnerSieg(z);
  if (droht.length >= 2) return { art: 'abwehr', spalte: droht[0]!, text: `Der Gegner droht doppelt (Spalten ${droht.map((s) => s + 1).join(' und ')}). Eine kannst du schließen – merk dir das Muster für später.` };
  if (droht.length === 1) return { art: 'abwehr', spalte: droht[0]!, text: `Achtung: In Spalte ${droht[0]! + 1} gewinnt der Gegner beim nächsten Zug. Blocke dort.` };
  const erlaubt = vierRegeln.zuege(z);
  // Fallen: Spalten, nach denen der Gegner direkt darüber gewinnt
  const fallen = erlaubt.filter((s) => siegSpalten(vierRegeln.ziehe(z, s)).includes(s));
  // Doppeldrohung: ein Zug, nach dem man selbst zwei Siegfelder hat
  for (const s of erlaubt) {
    if (fallen.includes(s)) continue;
    const n = vierRegeln.ziehe(z, s);
    if (siegSpalten({ ...n, amZug: z.amZug }).length >= 2) return { art: 'doppel', spalte: s, text: `Spalte ${s + 1} schafft zwei Drohungen auf einmal. Beide kann der Gegner nicht schließen.` };
  }
  if (fallen.length) return { art: 'falle', spalte: fallen[0]!, text: `Vorsicht mit Spalte ${fallen.map((s) => s + 1).join(', ')}: Danach gewinnt der Gegner direkt darüber.` };
  const mitte = Math.floor(SPALTEN / 2);
  if (z.zuege < 6 && vierRegeln.erlaubt(z, mitte)) return { art: 'regel', spalte: mitte, text: 'Die Mitte ist am stärksten: Durch Spalte 4 laufen die meisten möglichen Vierer.' };
  return { art: 'regel', spalte: null, text: 'Baue Drohungen von unten nach oben und achte auf Felder, die der Gegner unbedingt braucht.' };
}
