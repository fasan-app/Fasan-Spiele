// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Effekte mit Mehrwert („Juice“ nach Jonasson/Purho, GDC 2012): kurz, sparsam, nie im Weg. Kein Konfetti (Nutzer
// 22.12.: billig); kurzes Rütteln bei Wucht, schwebende Punkte, Lichtblitz. Alles aus bei „weniger Bewegung“ (System oder Einstellung). MPL-2.0
import { einst } from '../app/einstellungen.svelte';

export const still = () => einst.weniger || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);

/** Kurzes Rütteln eines Elements (0,1–0,3 s) für Wucht: Treffer, Verlust, Explosion. */
export function ruetteln(el: Element | null | undefined, staerke = 6, dauer = 220): void {
  if (!el || still()) return;
  const schritte = Array.from({ length: 6 }, (_, i) => {
    const s = staerke * (1 - i / 6);
    return { transform: `translate(${(Math.random() - 0.5) * 2 * s}px, ${(Math.random() - 0.5) * 2 * s}px)` };
  });
  (el as HTMLElement).animate([...schritte, { transform: 'none' }], { duration: dauer, easing: 'ease-out' });
}

/** Text, der kurz aufsteigt und verblasst (z. B. „+120“), an einer Bildschirmposition. */
export function schwebeText(text: string, x: number, y: number, farbe = 'var(--akzent)'): void {
  if (typeof document === 'undefined') return;
  const s = document.createElement('span');
  s.textContent = text; s.setAttribute('aria-hidden', 'true');
  s.style.cssText = `position:fixed;left:${x}px;top:${y}px;transform:translate(-50%,-50%);font:800 22px var(--schrift);color:${farbe};pointer-events:none;z-index:9998;text-shadow:0 2px 8px rgb(0 0 0 / .25)`;
  document.body.append(s);
  const a = s.animate([{ opacity: 0, transform: 'translate(-50%,-30%) scale(.7)' }, { opacity: 1, transform: 'translate(-50%,-80%) scale(1.1)', offset: 0.25 },
    { opacity: 0, transform: 'translate(-50%,-180%) scale(1)' }], { duration: still() ? 600 : 900, easing: 'cubic-bezier(.2,.7,.3,1)' });
  a.onfinish = () => s.remove();
}

/** Kurzer Lichtblitz über einem Element (Treffer, Erfolg). */
export function blitz(el: Element | null | undefined, farbe = 'rgb(255 255 255 / .55)'): void {
  if (!el || still()) return;
  (el as HTMLElement).animate([{ boxShadow: `0 0 0 0 ${farbe}, inset 0 0 0 999px ${farbe}` }, { boxShadow: '0 0 0 14px transparent, inset 0 0 0 999px transparent' }], { duration: 320, easing: 'ease-out' });
}

/** Seitenwechsel weich überblenden (View Transitions, wo vorhanden; sonst sofort). */
let laufend: Promise<void> = Promise.resolve();
/** Wird erfüllt, wenn der laufende Seitenübergang fertig ist (z. B. erst danach ein Eingabefeld fokussieren: die Tastatur
    verschiebt sonst die Ansicht mitten im Übergang, das sieht wie Flackern aus). */
export const uebergangFertig = (): Promise<void> => laufend;
export function wechsel(aendern: () => void): void {
  type VT = { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void> };
  const d = document as Document & { startViewTransition?: (f: () => void) => VT };
  if (still() || !d.startViewTransition) { aendern(); return; }
  const t = d.startViewTransition(aendern);
  // schnelles Weiterklicken bricht den Übergang ab: das ist gewollt, kein Fehler
  for (const p of [t.ready, t.finished, t.updateCallbackDone]) p?.catch(() => {});
  laufend = t.finished.catch(() => {});
}
