// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Bewegung der Brettsteine: nur transform und opacity, abgespielt über die Web Animations API (läuft im Compositor,
// keine Neuzeichnung durch Svelte je Bild, keine Filter auf bewegten Teilen). Bei „weniger Bewegung“ steht alles sofort am Ziel.
// Wird abgelöst, sobald das zentrale Modul ui/bewegung.ts da ist. MPL-2.0
import { einst } from '../../app/einstellungen.svelte';

export const wenigerBewegung = () => einst.weniger || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);

type Herein = { dx: number; dy: number; weg?: [number, number][]; schritt?: number } | null;
const punkteVon = (a: NonNullable<Herein>): [number, number][] => [[a.dx, a.dy], ...(a.weg ?? []), [0, 0]];
/** Zeit eines Teilstücks: wie von Hand gehoben und gesetzt, längere Wege etwas länger (ms) */
export const stueck = (l: number) => Math.round(Math.max(260, Math.min(440, 230 + l * 0.2)));
/** Gesamtdauer von `herein` in ms (für den Ablauf: der Computer zieht erst, wenn der Stein liegt) */
export function hereinDauer(a: Herein): number {
  if (!a || (!a.dx && !a.dy) || wenigerBewegung()) return 0;
  const p = punkteVon(a); let d = 0;
  for (let i = 1; i < p.length; i++) d += a.schritt ?? stueck(Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]));
  return d + 90;
}

/**
 * Svelte-Aktion: Stein kommt beim Erscheinen aus (dx, dy) in Brett-Einheiten, über `weg` (Mehrfachschlag). Wie von Hand: je Teilstück
 * anheben (größer, Schatten weiter weg; ausrollend), absetzen (fallend schneller), am Ziel kurz nachfedern. Nur transform.
 */
export function herein(n: Element, a: Herein) {
  if (!a || (!a.dx && !a.dy) || wenigerBewegung()) return;
  const el = n as SVGGElement;
  el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center';
  const p = punkteVon(a), zeiten = p.slice(1).map((q, i) => a.schritt ?? stueck(Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1])));
  const dauer = hereinDauer(a), tr = (x: number, y: number, s: number) => `translate(${x}px, ${y}px) scale(${s})`;
  const k: Keyframe[] = [];
  let t = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, ay] = p[i]!, [bx, by] = p[i + 1]!, l = Math.hypot(bx - ax, by - ay), hub = Math.min(1.16, 1.08 + l / 2500);
    k.push({ offset: t / dauer, transform: tr(ax, ay, 1), easing: 'cubic-bezier(.3,.6,.5,1)' });
    k.push({ offset: (t + zeiten[i]! * 0.45) / dauer, transform: tr(ax + (bx - ax) * 0.5, ay + (by - ay) * 0.5 - 8, hub), easing: 'cubic-bezier(.5,0,.75,.45)' });
    t += zeiten[i]! * 0.9;
    k.push({ offset: t / dauer, transform: tr(bx, by, i === p.length - 2 ? 0.96 : 0.98), easing: 'ease-out' });
    t += zeiten[i]! * 0.1;
  }
  k.push({ offset: Math.min(1, (t + 45) / dauer), transform: tr(0, 0, 1.02), easing: 'ease-out' }, { offset: 1, transform: tr(0, 0, 1) });
  el.animate(k, { duration: dauer });
}

/** Svelte-Aktion: geschlagener Stein bleibt kurz liegen und wird dann abgehoben (wird größer, zum Betrachter hin, und verschwindet). */
export function hinaus(n: Element, verzoegerung = 220) {
  const el = n as SVGGraphicsElement;
  el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center';
  if (wenigerBewegung()) { el.style.opacity = '0'; return; }
  el.animate([
    { opacity: 1, transform: 'translate(0, 0) scale(1)', easing: 'cubic-bezier(.3,.6,.5,1)' },
    { opacity: 1, transform: 'translate(0, -6px) scale(1.14)', offset: 0.35, easing: 'ease-in' },
    { opacity: 0, transform: 'translate(0, -22px) scale(1.3)' },
  ], { duration: 420, delay: verzoegerung, fill: 'forwards' });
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
  /** Geschlagen: erst ein Stoß in diese Richtung (Brett-Einheiten, vom Angreifer weg), dann im hohen Bogen heim */
  stoss?: [number, number];
}
/** Dauer eines Laufwegs in ms (für Ablauf und Computer: erst weiter, wenn die Figur steht) */
export const laufDauer = (w: Laufweg | null): number => (w && w.punkte.length ? (w.verzoegerung ?? 0) + (w.stoss ? 140 : 0) + w.punkte.length * w.schritt + 90 : 0);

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
    const stoss = w.stoss, vor = stoss ? 140 : 0; // geschlagen: kurzer Stoß, die Figur rutscht weg und kippt leicht
    const weg: [number, number][] = [...w.punkte, [0, 0]], n = weg.length - 1, dauer = vor + n * w.schritt + 90;
    const hub = 0.78; // Anteil des Schritts in der Luft, der Rest steht die Figur
    const k: Keyframe[] = [];
    const tr = (x: number, y: number, s: number, r = 0) => `translate(${x}px, ${y}px) scale(${s}) rotate(${r}deg)`;
    if (stoss) {
      const [ax, ay] = weg[0]!;
      k.push({ offset: 0, transform: tr(ax, ay, 1), easing: 'cubic-bezier(.1,.9,.3,1)' });
      k.push({ offset: 55 / dauer, transform: tr(ax + stoss[0], ay + stoss[1], 0.94, stoss[0] > 0 ? 14 : -14), easing: 'ease-out' });
      weg[0] = [ax + stoss[0], ay + stoss[1]];
      k.push({ offset: vor / dauer, transform: tr(weg[0][0], weg[0][1], 1, stoss[0] > 0 ? 8 : -8), easing: 'cubic-bezier(.3,.6,.5,1)' });
    }
    for (let i = 0; i < n; i++) {
      const [ax, ay] = weg[i]!, [bx, by] = weg[i + 1]!, t0 = (vor + i * w.schritt) / dauer, ts = w.schritt / dauer;
      const r0 = stoss && i === 0 ? (stoss[0] > 0 ? 8 : -8) : 0, lang = Math.hypot(bx - ax, by - ay) > 150;
      if (!(stoss && i === 0)) k.push({ offset: t0, transform: tr(ax, ay, 1, r0), easing: 'cubic-bezier(.3,.6,.5,1)' });
      // weiter Weg (heimgetragen): hoch heben, wie mit der Hand weggenommen
      k.push({ offset: t0 + ts * hub * 0.5, transform: tr((ax + bx) / 2, (ay + by) / 2 - (lang ? 40 : 7), lang ? 1.32 : 1.13, r0 / 2), easing: 'cubic-bezier(.5,0,.7,.4)' });
      k.push({ offset: t0 + ts * hub, transform: tr(bx, by, i === n - 1 ? 0.95 : 0.98), easing: 'ease-out' });
    }
    k.push({ offset: (vor + n * w.schritt) / dauer, transform: tr(0, 0, 1.02), easing: 'ease-out' }); // Nachfedern
    k.push({ offset: 1, transform: tr(0, 0, 1) });
    lauf?.cancel();
    lauf = el.animate(k, { duration: dauer, delay: w.verzoegerung ?? 0, fill: 'backwards' });
  };
  start(w);
  return { update: start, destroy: () => lauf?.cancel() };
}
