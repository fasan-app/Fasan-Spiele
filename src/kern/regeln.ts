// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vertrag für Spielregeln: reine Funktionen, deterministisch, ohne Uhr, ohne Zufall von außen (Zufall nur aus dem
// Strom der Partie). Damit kann jedes Gerät jeden Zug selbst prüfen und eine Partie aus der Zugkette nachrechnen. MPL-2.0
import type { Strom } from './zufall';

export type Ende = { sieger: number[]; grund: string } | null;

export interface Regeln<S, Z> {
  readonly id: string;
  /// Version der Regeln; eine Partie läuft bis zum Ende mit der Version, mit der sie begann.
  readonly version: number;
  /// Jeder Mitspieler darf jederzeit ziehen (nicht nur, wer „am Zug“ ist). Für Rahmen-Regeln ohne Reihenfolge (Buzzer). Gleichzeitige Züge löst die Gabelregel der Zugkette.
  readonly jederDarf?: boolean;
  start(spieler: number, optionen?: Record<string, unknown>): S;
  amZug(s: S): number;
  erlaubt(s: S, z: Z): boolean;
  ziehe(s: S, z: Z): S;
  ende(s: S): Ende;
  /// Alle erlaubten Züge (für Computergegner und Prüfungen).
  zuege(s: S): Z[];
  /// Optional, für Züge mit Zufall (Würfel, Rad): Braucht dieser Zug Zufall? Online legen dann alle Geräte ihren Beitrag fest und
  /// decken ihn auf (netz/partie.ts); `mitZufall` setzt den Zufallsteil aus dem gemeinsamen Strom ein, der Rest bleibt, wie der
  /// Spieler ihn wollte. Muss rein sein und denselben Zug liefern, egal welcher Zufallsteil vorher drinstand.
  zufall?(s: S, z: Z): boolean;
  mitZufall?(s: S, z: Z, strom: Strom): Z;
}
