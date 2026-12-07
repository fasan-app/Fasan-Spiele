// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Buzzer: Rahmen-Regeln. Die Zugkette trägt hier nur Raum, Bereitschaft und Teilnehmerliste einer Runde;
// die Reaktionszeiten selbst laufen in netz/buzzer.ts (Commit-Reveal, Signal, gegenseitige Prüfung). Eine Partie = eine Runde.
// Zug „fertig“ beendet die Runde, wenn ihr Ergebnis steht; jeder Mitspieler darf ihn senden (fällt einer aus, beendet ein anderer).
import type { Regeln } from '../../kern/regeln';

export interface BuzzerZustand { fertig: boolean; spieler: number }
export type BuzzerZug = 'fertig';

export const buzzerRegeln: Regeln<BuzzerZustand, BuzzerZug> = {
  id: 'buzzer',
  version: 1,
  jederDarf: true,
  start: (spieler) => ({ fertig: false, spieler }),
  amZug: () => 0,
  erlaubt: (s, z) => !s.fertig && z === 'fertig',
  ziehe: (s) => ({ ...s, fertig: true }),
  ende: (s) => (s.fertig ? { sieger: [], grund: 'fertig' } : null),
  zuege: (s) => (s.fertig ? [] : ['fertig']),
};
