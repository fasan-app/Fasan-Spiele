// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Vier in einer Reihe als Bild auf einer Leinwand (für Standbild und Video der Wiederholung). Farben aus dem Stil.
import { SPALTEN, REIHEN, type VierZustand } from './regeln';

export function farben() {
  const c = getComputedStyle(document.documentElement), v = (n: string) => c.getPropertyValue(n).trim();
  return { s1: v('--stein1'), s2: v('--stein2'), brett: v('--brett'), loch: v('--loch'), grund: v('--grund'), text: v('--text') };
}

/** Zeichnet das Brett; `fallend` = ein Stein, der gerade fällt (Spalte, Reihe, Versatz nach oben in Brett-Einheiten). */
export function zeichneVier(c: CanvasRenderingContext2D, z: VierZustand, f = farben(), fallend?: { c: number; r: number; dy: number; p: number }, unten = ''): void {
  c.fillStyle = f.grund; c.fillRect(0, 0, 700, 700);
  c.save(); c.translate(0, 40);
  c.fillStyle = f.loch; c.beginPath(); c.roundRect(0, 0, 700, 600, 28); c.fill();
  const stein = (x: number, y: number, p: number) => { c.fillStyle = p === 0 ? f.s1 : f.s2; c.beginPath(); c.arc(x, y, 40, 0, Math.PI * 2); c.fill(); };
  for (let s = 0; s < SPALTEN; s++) for (let r = 0; r < REIHEN; r++) {
    const p = z.felder[s]![r]!;
    if (p >= 0 && !(fallend && fallend.c === s && fallend.r === r)) stein(s * 100 + 50, (REIHEN - 1 - r) * 100 + 50, p);
  }
  if (fallend) stein(fallend.c * 100 + 50, (REIHEN - 1 - fallend.r) * 100 + 50 + fallend.dy, fallend.p);
  // Brett mit Löchern darüber
  c.fillStyle = f.brett; c.beginPath(); c.roundRect(0, 0, 700, 600, 28);
  for (let s = 0; s < SPALTEN; s++) for (let r = 0; r < REIHEN; r++) { c.moveTo(s * 100 + 90, r * 100 + 50); c.arc(s * 100 + 50, r * 100 + 50, 40, 0, Math.PI * 2, true); }
  c.fill();
  for (const [s, r] of z.linie ?? []) { c.strokeStyle = f.grund; c.lineWidth = 8; c.beginPath(); c.arc(s * 100 + 50, (REIHEN - 1 - r) * 100 + 50, 22, 0, Math.PI * 2); c.stroke(); }
  c.restore();
  if (unten) { c.fillStyle = f.text; c.font = '600 28px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(unten, 350, 685); }
}
