// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – zentrales Bewegungsmodul. Alle Spiele bewegen Dinge hierüber, damit Qualität und Leistung an einer Stelle stimmen.
// Grundsatz: nur transform und opacity animieren, über die Web Animations API (läuft im Compositor, auch wenn das Skript beschäftigt
// ist); Kurven als CSS linear() aus einer echten Funktion, damit Klang und Bild exakt zusammenpassen. „Weniger Bewegung“ kürzt alles.
import { still } from './effekte';

/** Kurvenfunktionen u ∈ [0,1] → Fortschritt. */
export const KURVEN = {
  /** Ausrollen mit Reibung (Rad, Würfel): schnell los, lang auslaufen. */
  ausrollen: (u: number) => 1 - (1 - u) ** 4,
  /** Weich ein und aus. */
  weich: (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2),
  /** Fallen mit Schwerkraft und kleinem Aufprall-Federn (Steine). */
  fallen: (u: number) => {
    const a = 0.72; // bis hier freier Fall, danach zwei kleine Sprünge
    if (u < a) return (u / a) ** 2;
    const r = (u - a) / (1 - a), h = 0.06 * Math.abs(Math.sin(r * Math.PI * 2)) * (1 - r);
    return 1 - h;
  },
} satisfies Record<string, (u: number) => number>;

/** Gedämpfte Feder (Masse 1): liefert eine Kurvenfunktion, die über 1 hinausschwingt und sich setzt. */
export function feder(steifigkeit = 260, daempfung = 18): (u: number) => number {
  const w0 = Math.sqrt(steifigkeit), z = daempfung / (2 * w0), dauer = federDauer(steifigkeit, daempfung) / 1000;
  return (u: number) => {
    const t = u * dauer;
    if (z < 1) { const wd = w0 * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t)); }
    return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  };
}
/** Zeit in ms, bis die Feder auf 0,1 % zur Ruhe kommt. */
export function federDauer(steifigkeit = 260, daempfung = 18): number {
  const w0 = Math.sqrt(steifigkeit), z = daempfung / (2 * w0);
  return Math.min(2000, Math.round((Math.log(1000) / (z * w0)) * 1000));
}

const linearGeht = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)');
/** Kurve als CSS-Easing: linear() mit Stützstellen; ohne Unterstützung eine passende Bézierkurve. */
export function easing(f: (u: number) => number, punkte = 48, ersatz = 'cubic-bezier(.2,.8,.2,1)'): string {
  if (!linearGeht) return ersatz;
  const w: string[] = [];
  for (let i = 0; i <= punkte; i++) w.push((Math.round(f(i / punkte) * 10000) / 10000).toString());
  return `linear(${w.join(', ')})`;
}

export interface Lauf { animation: Animation | null; fertig: Promise<void>; /** Fortschritt der Kurve zum Zeitpunkt jetzt (für Klang/Haptik). */ stand(): number }

/** Bewegt ein Element zwischen Transform-Zuständen (nur Compositor-Eigenschaften). Bleibt am Ende stehen. */
export function bewege(el: Element, von: Keyframe, bis: Keyframe, dauer: number, f: (u: number) => number = KURVEN.weich): Lauf {
  const d = still() ? Math.min(dauer, 180) : dauer, t0 = performance.now();
  const a = el.animate([von, bis], { duration: d, easing: easing(f), fill: 'forwards' });
  const fertig = a.finished.then(() => { try { a.commitStyles(); a.cancel(); } catch { /* Element weg */ } }, () => {});
  return { animation: a, fertig, stand: () => f(Math.min(1, (performance.now() - t0) / d)) };
}

/** Kurzes Nachfedern um die Ruhelage (z. B. Zeiger am Rad, Stein beim Aufsetzen). */
export function wippe(el: Element, ausschlag: string, dauer = 260): void {
  if (still()) return;
  el.animate([{ transform: ausschlag }, { transform: 'rotate(0deg)' }], { duration: dauer, easing: easing(feder(420, 14)) });
}
