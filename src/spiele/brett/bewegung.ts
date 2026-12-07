// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Bewegung der Brettsteine: nur transform und opacity, abgespielt über die Web Animations API (läuft im Compositor,
// keine Neuzeichnung durch Svelte je Bild, keine Filter auf bewegten Teilen). Bei „weniger Bewegung“ steht alles sofort am Ziel.
// Wird abgelöst, sobald das zentrale Modul ui/bewegung.ts da ist. MPL-2.0
import { einst } from '../../app/einstellungen.svelte';

export const wenigerBewegung = () => einst.weniger || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const SANFT = 'cubic-bezier(.22,.8,.3,1)';

/** Svelte-Aktion: Stein kommt beim Erscheinen aus der Richtung (dx, dy) in Brett-Einheiten; `weg` = Zwischenpunkte (Mehrfachschlag). */
export function herein(n: Element, a: { dx: number; dy: number; weg?: [number, number][]; schritt?: number } | null) {
  if (!a || (!a.dx && !a.dy) || wenigerBewegung()) return;
  const punkte: [number, number][] = [[a.dx, a.dy], ...(a.weg ?? []), [0, 0]];
  let laenge = 0;
  for (let i = 1; i < punkte.length; i++) laenge += Math.hypot(punkte[i]![0] - punkte[i - 1]![0], punkte[i]![1] - punkte[i - 1]![1]);
  const dauer = a.schritt ? a.schritt * (punkte.length - 1) : Math.min(260 * (punkte.length - 1), 200 + laenge * 0.28);
  let bis = 0;
  const frames = punkte.map(([x, y], i) => {
    if (i) bis += Math.hypot(x - punkte[i - 1]![0], y - punkte[i - 1]![1]);
    return { transform: `translate(${x}px, ${y}px)`, offset: laenge ? bis / laenge : i / (punkte.length - 1) };
  });
  (n as HTMLElement).animate(frames, { duration: dauer, easing: a.schritt ? 'linear' : SANFT });
}

/** Svelte-Aktion: geschlagener Stein bleibt kurz stehen und schrumpft dann weg (bleibt danach unsichtbar). */
export function hinaus(n: Element, verzoegerung = 220) {
  const el = n as SVGGraphicsElement;
  el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center';
  if (wenigerBewegung()) { el.style.opacity = '0'; return; }
  el.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.4)' }], { duration: 300, delay: verzoegerung, easing: 'ease-in', fill: 'forwards' });
}
