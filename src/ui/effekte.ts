// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Effekte mit Mehrwert („Juice“ nach Jonasson/Purho, GDC 2012): kurz, sparsam, nie im Weg. Konfetti bei Erfolgen,
// kurzes Rütteln bei Wucht, schwebende Punkte, Lichtblitz. Alles aus bei „weniger Bewegung“ (System oder Einstellung). MPL-2.0
import { einst } from '../app/einstellungen.svelte';

export const still = () => einst.weniger || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);

let leinwand: HTMLCanvasElement | null = null;
type Teil = { x: number; y: number; vx: number; vy: number; w: number; d: number; f: string; t: number; form: number };
let teile: Teil[] = [];
let laeuft = false;
const FARBEN = ['#E5484D', '#F28C28', '#E9B23C', '#2BB673', '#3B82F6', '#A855F7', '#FFFFFF'];

function schleife() {
  if (!leinwand) return;
  const c = leinwand.getContext('2d')!, dpr = Math.min(2, devicePixelRatio || 1);
  const W = innerWidth, H = innerHeight;
  if (leinwand.width !== W * dpr) { leinwand.width = W * dpr; leinwand.height = H * dpr; }
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const dt = 1 / 60;
  teile = teile.filter((p) => (p.t += dt) < 3.2 && p.y < H + 40);
  for (const p of teile) {
    p.vy += 900 * dt; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.d += p.w * dt;
    c.save(); c.translate(p.x, p.y); c.rotate(p.d); c.scale(1, Math.cos(p.d * 2.3));
    c.globalAlpha = Math.min(1, (3.2 - p.t) * 2); c.fillStyle = p.f;
    if (p.form) c.fillRect(-5, -3, 10, 6); else { c.beginPath(); c.arc(0, 0, 4, 0, Math.PI * 2); c.fill(); }
    c.restore();
  }
  if (teile.length) requestAnimationFrame(schleife);
  else { laeuft = false; leinwand.remove(); leinwand = null; }
}

/** Konfetti aus einem Punkt (Standard: Mitte unten), z. B. bei Sieg oder Bestwert. */
export function konfetti(menge = 120, ursprung?: { x: number; y: number }): void {
  if (still() || typeof document === 'undefined') return;
  if (!leinwand) {
    leinwand = document.createElement('canvas');
    leinwand.setAttribute('aria-hidden', 'true');
    leinwand.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999';
    document.body.append(leinwand);
  }
  const o = ursprung ?? { x: innerWidth / 2, y: innerHeight * 0.75 };
  for (let i = 0; i < menge; i++) {
    const w = -Math.PI / 2 + (Math.random() - 0.5) * 1.3, v = 500 + Math.random() * 650;
    teile.push({ x: o.x, y: o.y, vx: Math.cos(w) * v, vy: Math.sin(w) * v, w: (Math.random() - 0.5) * 14, d: Math.random() * 6, f: FARBEN[i % FARBEN.length]!, t: 0, form: i % 3 });
  }
  if (!laeuft) { laeuft = true; requestAnimationFrame(schleife); }
}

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
