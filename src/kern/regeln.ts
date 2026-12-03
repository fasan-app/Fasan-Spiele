// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vertrag für Spielregeln: reine Funktionen, deterministisch, ohne Uhr, ohne Zufall von außen (Zufall nur aus dem
// Strom der Partie). Damit kann jedes Gerät jeden Zug selbst prüfen und eine Partie aus der Zugkette nachrechnen. MPL-2.0

export type Ende = { sieger: number[]; grund: string } | null;

export interface Regeln<S, Z> {
  readonly id: string;
  /// Version der Regeln; eine Partie läuft bis zum Ende mit der Version, mit der sie begann.
  readonly version: number;
  start(spieler: number, optionen?: Record<string, unknown>): S;
  amZug(s: S): number;
  erlaubt(s: S, z: Z): boolean;
  ziehe(s: S, z: Z): S;
  ende(s: S): Ende;
  /// Alle erlaubten Züge (für Computergegner und Prüfungen).
  zuege(s: S): Z[];
}
