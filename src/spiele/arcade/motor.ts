// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Arcade-Motor: gemeinsame Grundlage für alle Arcade-Spiele. Jedes Spiel rechnet in einer festen Welt (z. B.
// 360 × 640) mit festem Zeitschritt (1/120 s), damit es auf jedem Bildschirm und jeder Bildrate gleich schnell und gleich schwer ist.
// Eingaben (Finger, Maus, Tasten) kommen einheitlich als `Eingabe` an. Zufall über einen Samen, damit Läufe nachprüfbar sind. MPL-2.0

export interface Eingabe {
  /** Finger/Maus in Weltkoordinaten, null wenn nichts gedrückt ist. */
  x: number | null; y: number | null;
  gedrueckt: boolean;
  /** neu gedrückt seit dem letzten Schritt (einmal je Druck) */
  tipp: boolean;
  links: boolean; rechts: boolean; hoch: boolean; runter: boolean; aktion: boolean;
  /** Wisch seit dem letzten Schritt: 'l' | 'r' | 'o' | 'u' | null */
  wisch: 'l' | 'r' | 'o' | 'u' | null;
}

export type Klangart = 'tick' | 'treffer' | 'boom' | 'punkt' | 'verloren' | 'stufe';

export interface Arcade {
  /** Weltgröße */
  readonly W: number; readonly H: number;
  punkte: number;
  leben: number;
  stufe: number;
  vorbei: boolean;
  /** Ein fester Zeitschritt in Sekunden. */
  schritt(dt: number, e: Eingabe): void;
  zeichne(c: CanvasRenderingContext2D, zeit: number): void;
  /** Klänge, die seit dem letzten Abholen fällig sind (der Rahmen spielt sie). */
  klaenge: Klangart[];
}

/** Kleiner, schneller Zufallsgenerator mit Samen (mulberry32). Für Spielabläufe, nicht für Würfel um Einsätze. */
export function zufall(samen: number): () => number {
  let a = samen >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const klemme = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Kreis gegen Rechteck (Rechteck mittig an x, y mit halber Breite/Höhe). */
export function kreisRechteck(cx: number, cy: number, r: number, x: number, y: number, hb: number, hh: number): boolean {
  const dx = Math.abs(cx - x), dy = Math.abs(cy - y);
  if (dx > hb + r || dy > hh + r) return false;
  if (dx <= hb || dy <= hh) return true;
  return (dx - hb) ** 2 + (dy - hh) ** 2 <= r * r;
}

export const leereEingabe = (): Eingabe => ({ x: null, y: null, gedrueckt: false, tipp: false, links: false, rechts: false, hoch: false, runter: false, aktion: false, wisch: null });
