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

export interface Laufweg {
  /** Kennung des Zugs: nur eine neue Kennung startet eine Bewegung (die Figur bleibt dasselbe Element, nichts wird neu aufgebaut) */
  id: number;
  /** Stationen vom Start bis vor das Ziel, relativ zum Ziel (Brett-Einheiten); das Ziel selbst ist (0, 0) */
  punkte: [number, number][];
  /** Zeit je Feld in ms (Hüpfer plus kurzes Aufsetzen) */
  schritt: number;
  /** Wartezeit vor dem Start (z. B. geschlagene Figur: erst wenn der Angreifer gelandet ist) */
  verzoegerung?: number;
}
/** Dauer eines Laufwegs in ms (für Ablauf und Computer: erst weiter, wenn die Figur steht) */
export const laufDauer = (w: Laufweg | null): number => (w && w.punkte.length ? (w.verzoegerung ?? 0) + w.punkte.length * w.schritt + 90 : 0);

/**
 * Svelte-Aktion: Figur hüpft Feld für Feld zum Ziel, wie von Hand gesetzt. Je Feld: anheben (größer, schneller werdend langsamer),
 * absetzen (fallend schneller), kurz stehen; am Ziel ein kleines Nachfedern. Jeder Schritt bekommt dieselbe Zeit, kein Feld wird
 * ausgelassen. Nur transform (Compositor). Nur eine neue Kennung startet eine Bewegung; andere Änderungen am Brett lassen das Element
 * und seine laufende Bewegung unberührt (früher wurde die Figur beim nächsten Zug neu aufgebaut und sprang ans Ziel).
 */
export function schreiten(n: Element, w: Laufweg | null) {
  const el = n as SVGGElement;
  el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center';
  let id = -1, lauf: Animation | null = null;
  const start = (w: Laufweg | null) => {
    if (!w || w.id === id) return;
    id = w.id;
    if (!w.punkte.length || wenigerBewegung()) return;
    const weg: [number, number][] = [...w.punkte, [0, 0]], n = weg.length - 1, dauer = n * w.schritt + 90;
    const hub = 0.78; // Anteil des Schritts in der Luft, der Rest steht die Figur
    const k: Keyframe[] = [];
    const tr = (x: number, y: number, s: number) => `translate(${x}px, ${y}px) scale(${s})`;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = weg[i]!, [bx, by] = weg[i + 1]!, t0 = (i * w.schritt) / dauer, ts = w.schritt / dauer;
      k.push({ offset: t0, transform: tr(ax, ay, 1), easing: 'cubic-bezier(.3,.6,.5,1)' });
      k.push({ offset: t0 + ts * hub * 0.5, transform: tr((ax + bx) / 2, (ay + by) / 2 - 7, 1.13), easing: 'cubic-bezier(.5,0,.7,.4)' });
      k.push({ offset: t0 + ts * hub, transform: tr(bx, by, i === n - 1 ? 0.95 : 0.98), easing: 'ease-out' });
    }
    k.push({ offset: (n * w.schritt) / dauer, transform: tr(0, 0, 1.02), easing: 'ease-out' }); // Nachfedern
    k.push({ offset: 1, transform: tr(0, 0, 1) });
    lauf?.cancel();
    lauf = el.animate(k, { duration: dauer, delay: w.verzoegerung ?? 0, fill: 'backwards' });
  };
  start(w);
  return { update: start, destroy: () => lauf?.cancel() };
}
