// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Bewegung und Bedenkzeit für Vier in einer Reihe (rein, testbar).
// Fallen: Weg s = ½·g·t² → Dauer wächst mit der Wurzel der Höhe; danach ein gedämpfter Rückprall (ca. 7 % der Höhe, höchstens
// 22 Einheiten) und ein winziger zweiter. Bedenkzeit des Computers: menschlich schwankend, kurz bei wenigen Möglichkeiten,
// länger im Mittelspiel – wie in einem Schachprogramm-Patent beschrieben, das Bedenkzeit zufällig streckt, um menschlich zu wirken.
import { REIHEN } from './regeln';

const START = 36 - 40; // Mitte des schwebenden Steins über dem Brett (Brett ist um 40 nach unten versetzt)
export const hoehe = (reihe: number) => (REIHEN - 1 - reihe) * 100 + 50 - START;

/// Dauer bis zum ersten Aufprall in ms.
export const fallDauer = (reihe: number) => Math.round(150 * Math.sqrt(hoehe(reihe) / 100));

/// Versatz in Brett-Einheiten (negativ = über dem Ziel) für Fortschritt t ∈ [0,1] der Gesamtanimation (1,55 × Falldauer).
export function fallWeg(t: number, reihe: number): number {
  const h = hoehe(reihe), T = 1.55, x = t * T; // x in Vielfachen der Falldauer
  if (x <= 1) return -h * (1 - x * x);
  const b1 = Math.min(22, h * 0.07), b2 = b1 * 0.25;
  if (x <= 1.4) { const u = (x - 1) / 0.4; return -b1 * 4 * u * (1 - u); }
  const u = Math.min(1, (x - 1.4) / 0.15); return -b2 * 4 * u * (1 - u);
}

/// Bedenkzeit in ms: Grundzeit 450–1150 ms, +0–500 ms im Mittelspiel, kurz (350–650 ms) wenn nur ein Zug geht.
export function bedenkzeit(moeglich: number, zuegeBisher: number, zufall: number): number {
  if (moeglich <= 1) return 350 + zufall * 300;
  const mitte = zuegeBisher > 4 && zuegeBisher < 30 ? 500 * Math.min(1, moeglich / 7) : 0;
  return 450 + zufall * 700 + mitte;
}
