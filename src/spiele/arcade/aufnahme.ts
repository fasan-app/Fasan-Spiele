// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Aufnahme und Wiederholung für Arcade-Spiele. Weil jedes Spiel mit festem Zeitschritt und Samen läuft, reicht es,
// die Eingaben zu speichern: Die Wiederholung rechnet das Spiel exakt nach (wie „Laden = Nachrechnen“ bei Brettspielen).
// Gespeichert werden nur Änderungen der Eingabe, das hält eine Partie bei wenigen Kilobyte. MPL-2.0
import { leereEingabe, type Arcade, type Eingabe } from './motor';

export interface Aufnahme { v: 1; id: string; option: number; samen: number; schritte: number; punkte: number; zeit: number; aenderungen: [number, Kurz][] }
/** x, y (auf 0,5 gerundet, -1 = keiner), dann Bits: gedrückt, tipp, links, rechts, hoch, runter, aktion; dann Wisch (0–4). */
type Kurz = [number, number, number, number];
const WISCH = [null, 'l', 'r', 'o', 'u'] as const;

export function kurz(e: Eingabe): Kurz {
  const bits = [e.gedrueckt, e.tipp, e.links, e.rechts, e.hoch, e.runter, e.aktion].reduce((a, b, i) => a | (b ? 1 << i : 0), 0);
  const r = (v: number | null) => (v === null ? -1 : Math.round(v * 2) / 2);
  return [r(e.x), r(e.y), bits, WISCH.indexOf(e.wisch)];
}
export function lang(k: Kurz): Eingabe {
  const b = (i: number) => (k[2] & (1 << i)) !== 0;
  return { x: k[0] < 0 ? null : k[0], y: k[1] < 0 ? null : k[1], gedrueckt: b(0), tipp: b(1), links: b(2), rechts: b(3), hoch: b(4), runter: b(5), aktion: b(6), wisch: WISCH[k[3]] ?? null };
}

export class Rekorder {
  private letzte = '';
  readonly aenderungen: [number, Kurz][] = [];
  schritt = 0;
  /** Merkt die Eingabe dieses Schritts. Rundet sie vorher in der Eingabe selbst, damit Spiel und Wiederholung exakt dasselbe sehen. */
  merke(e: Eingabe): void {
    if (e.x !== null) e.x = Math.round(e.x * 2) / 2;
    if (e.y !== null) e.y = Math.round(e.y * 2) / 2;
    const k = kurz(e), s = k.join(',');
    if (s !== this.letzte) { this.aenderungen.push([this.schritt, k]); this.letzte = s; }
    this.schritt++;
  }
}

/** Spielt eine Aufnahme bis Schritt `bis` nach und gibt das Spiel in genau diesem Zustand zurück. */
export function nachrechnen(neu: (o: number, s: number) => Arcade, a: Aufnahme, bis = a.schritte, dt = 1 / 120): Arcade {
  const sp = neu(a.option, a.samen);
  let e = leereEingabe(), k = 0;
  for (let i = 0; i < bis && !sp.vorbei; i++) {
    while (k < a.aenderungen.length && a.aenderungen[k]![0] <= i) e = lang(a.aenderungen[k++]![1]);
    sp.schritt(dt, e);
    sp.klaenge.length = 0;
  }
  return sp;
}

/** Läuft ab einem nachgerechneten Stand Schritt für Schritt weiter (für flüssiges Abspielen ohne Neuberechnung). */
export class Abspieler {
  private k = 0; private e = leereEingabe();
  spiel: Arcade; schritt = 0;
  constructor(private neu: (o: number, s: number) => Arcade, readonly a: Aufnahme) { this.spiel = neu(a.option, a.samen); }
  gehe(ziel: number): void {
    if (ziel < this.schritt) { this.spiel = this.neu(this.a.option, this.a.samen); this.schritt = 0; this.k = 0; this.e = leereEingabe(); }
    while (this.schritt < ziel && this.schritt < this.a.schritte && !this.spiel.vorbei) this.eins(true);
  }
  eins(still = false): void {
    while (this.k < this.a.aenderungen.length && this.a.aenderungen[this.k]![0] <= this.schritt) this.e = lang(this.a.aenderungen[this.k++]![1]);
    this.spiel.schritt(1 / 120, this.e);
    if (still) this.spiel.klaenge.length = 0;
    this.schritt++;
  }
}
