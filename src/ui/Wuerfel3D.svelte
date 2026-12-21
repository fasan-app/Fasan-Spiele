<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – geworfener Würfel in 3D über einer Spielfläche (Sperrsteine; für jedes Würfelspiel nutzbar). Die Bahn kommt aus
     wuerfelwurf.ts (Flug, Aufschläge, Kippen über die Kante, Endlage = vorgegebene Augen). Abgespielt als eine Compositor-Animation je
     Teil (matrix3d), keine Neuzeichnung je Bild. Licht: Jede Fläche wird je nach Lage zum Licht (oben links) heller oder dunkler, der
     Schatten wird mit der Höhe größer, weicher und blasser. Ton und Vibration genau bei jedem Aufschlag. Liegt über der Fläche, fängt
     keine Eingaben ab. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { dreh, matrixCss, NORMALE, wurfBahn, type M3, type WurfBild } from './wuerfelwurf';
  import { spieleKlang, vibriere } from './rueckmeldung';

  let { kante = 40, farbe = '#E9C48F', augenFarbe = '#2A180B', greifbar = false, onwurf }: {
    kante?: number; farbe?: string; augenFarbe?: string;
    /** Darf der Würfel jetzt mit dem Finger aufgenommen und geworfen werden? */
    greifbar?: boolean;
    /** Losgelassen: Der Wurf soll stattfinden (die Augen kommen vom Spiel, danach ruft es werfen() auf) */
    onwurf?: () => void;
  } = $props();
  let flaeche: HTMLDivElement | undefined = $state(), wuerfel: HTMLDivElement | undefined = $state(), schatten: HTMLDivElement | undefined = $state();
  const flaechen: (HTMLDivElement | undefined)[] = $state([]);
  let sichtbar = $state(false);
  let laufend: Animation[] = [], uhren: ReturnType<typeof setTimeout>[] = [];
  const PUNKTE: Record<number, [number, number][]> = {
    1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
  };
  // Lage jeder Fläche im Würfel (CSS), passend zu NORMALE in wuerfelwurf.ts
  const LAGE: Record<number, string> = { 1: '', 6: 'rotateY(180deg)', 3: 'rotateY(90deg)', 4: 'rotateY(-90deg)', 2: 'rotateX(-90deg)', 5: 'rotateX(90deg)' };
  const LICHT = (() => { const v = [-0.45, -0.55, 1], l = Math.hypot(...v); return v.map((x) => x / l) as [number, number, number]; })();

  function stopp() { for (const a of laufend) a.cancel(); laufend = []; for (const u of uhren) clearTimeout(u); uhren = []; }
  onDestroy(stopp);

  /**
   * Wirft den Würfel: Start (x0, y0) und ungefähre Ruhelage (x1, y1) als Anteil der Fläche (0…1). Löst auf, wenn er liegt.
   * Bei „weniger Bewegung“ (`ruhig`) erscheint er sofort liegend.
   */
  export function werfen(augen: number, x0: number, y0: number, x1: number, y1: number, ruhig = false): Promise<void> {
    stopp();
    if (!flaeche || !wuerfel || !schatten) return Promise.resolve();
    const r = flaeche.getBoundingClientRect(), W = r.width, H = r.height;
    let b;
    const h = hand; hand = null;
    if (h) {
      // Aus der Hand: Richtung und Weite aus dem Schwung des Fingers, Lage und Höhe genau wie beim Loslassen
      const v = Math.hypot(h.vx, h.vy), dx = v > 40 ? h.vx / v : 0, dy = v > 40 ? h.vy / v : -1;
      const weite = Math.max(kante * 1.4, Math.min(Math.hypot(W, H) * 0.6, v * 0.42)), rand = kante;
      const zx = Math.max(rand, Math.min(W - rand, h.x + dx * weite)), zy = Math.max(rand, Math.min(H - rand, h.y + dy * weite));
      b = wurfBahn(augen, kante, h.x, h.y, zx, zy, Math.random, 60, { m: h.m, h: h.h, hub: Math.max(0.15, Math.min(1.2, v / 1400)) });
    } else b = wurfBahn(augen, kante, x0 * W, y0 * H, x1 * W, y1 * H);
    liegt = b.bilder.at(-1)!;
    const bilder = ruhig ? [b.bilder.at(-1)!] : b.bilder, dauer = ruhig ? 1 : b.dauer * 1000;
    sichtbar = true;
    const off = (i: number) => (bilder.length > 1 ? bilder[i]!.t / b.dauer : 0);
    const opt: KeyframeAnimationOptions = { duration: dauer, easing: 'linear', fill: 'forwards' };
    laufend.push(wuerfel.animate(bilder.map((x, i) => ({ offset: off(i), transform: matrixCss(x, kante) })), opt));
    // Schatten: liegt auf dem Tisch, wandert mit der Höhe nach rechts unten (Licht oben links), wird größer und blasser (nur transform/opacity)
    laufend.push(schatten.animate(bilder.map((x, i) => {
      const k = x.h / kante;
      return { offset: off(i), transform: `translate(${x.x + 3 + x.h * 0.35}px, ${x.y + 4 + x.h * 0.45}px) scale(${1 + k * 0.25})`, opacity: Math.max(0.12, 0.45 - k * 0.11) };
    }), opt));
    // Licht je Fläche: Normale in der Welt gegen die Lichtrichtung
    for (let f = 1; f <= 6; f++) {
      const el = flaechen[f], n = NORMALE[f]!;
      if (!el) continue;
      laufend.push(el.animate(bilder.map((x, i) => {
        const m = x.m, wx = m[0] * n[0] + m[1] * n[1] + m[2] * n[2], wy = m[3] * n[0] + m[4] * n[1] + m[5] * n[2], wz = m[6] * n[0] + m[7] * n[1] + m[8] * n[2];
        const hell = Math.max(0, wx * LICHT[0] + wy * LICHT[1] + wz * LICHT[2]);
        return { offset: off(i), opacity: 0.55 * (1 - hell) };
      }), opt));
    }
    if (!ruhig) for (const a of b.aufschlaege) uhren.push(setTimeout(() => {
      // Holz auf Holz: kleiner Würfel klingt höher; Kippen über die Kante nur leise
      spieleKlang('holz', a.art === 'boden' ? 0.35 + a.staerke * 0.6 : a.staerke, a.art === 'boden' ? 1.25 + Math.random() * 0.15 : 1.4);
      if (a.art === 'boden') vibriere(Math.round(4 + a.staerke * 10));
    }, a.t * 1000));
    return new Promise((ok) => uhren.push(setTimeout(ok, dauer)));
  }
  /** Würfel ausblenden (nach dem Liegen, bevor gezogen wird) */
  export function weg() {
    if (!wuerfel || !sichtbar || zieht) return;
    ausblenden?.cancel();
    const a = flaeche!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out' });
    ausblenden = a;
    a.onfinish = () => { if (ausblenden !== a) return; ausblenden = null; stopp(); sichtbar = false; };
  }
  let ausblenden: Animation | null = null;

  // ---- Von Hand werfen (Nutzer 21.12.): gedrückt halten = aufnehmen, bewegen, loslassen = werfen mit dem Schwung des Fingers ----
  let liegt: WurfBild | null = null, hand: { x: number; y: number; h: number; m: M3; vx: number; vy: number } | null = null;
  let zieht = $state(false);
  /** Ein Bild ohne Animation zeigen (gehalten oder liegend) */
  function zeige(x: WurfBild) {
    if (!wuerfel || !schatten) return;
    for (const a of laufend) a.cancel(); laufend = [];
    wuerfel.style.transform = matrixCss(x, kante);
    const k = x.h / kante;
    schatten.style.transform = `translate(${x.x + 3 + x.h * 0.35}px, ${x.y + 4 + x.h * 0.45}px) scale(${1 + k * 0.25})`;
    schatten.style.opacity = String(Math.max(0.12, 0.45 - k * 0.11));
    for (let f = 1; f <= 6; f++) {
      const el = flaechen[f], n = NORMALE[f]!, m = x.m;
      if (!el) continue;
      const wx = m[0] * n[0] + m[1] * n[1] + m[2] * n[2], wy = m[3] * n[0] + m[4] * n[1] + m[5] * n[2], wz = m[6] * n[0] + m[7] * n[1] + m[8] * n[2];
      el.style.opacity = String(0.55 * (1 - Math.max(0, wx * LICHT[0] + wy * LICHT[1] + wz * LICHT[2])));
    }
  }
  /** Würfel liegt bereit zum Greifen (an der letzten Stelle, sonst bei (x, y) als Anteil der Fläche) */
  export function bereitlegen(x: number, y: number) {
    if (!flaeche || zieht) return;
    if (ausblenden) { ausblenden.cancel(); ausblenden = null; sichtbar = false; } // laufendes Ausblenden abbrechen, dann neu einblenden
    const r = flaeche.getBoundingClientRect();
    if (!liegt) liegt = { t: 0, x: x * r.width, y: y * r.height, h: 0, m: dreh(0, 0, 1, Math.random() * Math.PI * 2) };
    if (!sichtbar) { sichtbar = true; flaeche.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }); }
    zeige(liegt);
  }
  let proben: { t: number; x: number; y: number }[] = [], griff = { dx: 0, dy: 0 }, zeiger = -1, hebt = 0;
  function runter(e: PointerEvent) {
    if (!greifbar || !liegt || !flaeche) return;
    const r = flaeche.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    if (Math.hypot(px - liegt.x, py - liegt.y) > kante * 1.4) return; // nur am Würfel anfassen
    e.preventDefault(); e.stopPropagation();
    zeiger = e.pointerId; (e.target as Element).setPointerCapture(e.pointerId);
    griff = { dx: liegt.x - px, dy: liegt.y - py }; zieht = true; hebt = performance.now();
    proben = [{ t: e.timeStamp, x: liegt.x, y: liegt.y }];
    spieleKlang('holz', 0.25, 1.5); vibriere(6); // vom Tisch genommen
    halten(liegt.x, liegt.y, 0, 0);
  }
  function halten(x: number, y: number, vx: number, vy: number) {
    if (!liegt) return;
    // anheben (in 120 ms auf Handhöhe), in Bewegungsrichtung leicht kippen, wie in der Hand gehalten
    const h = kante * 1.3 * Math.min(1, (performance.now() - hebt) / 120), v = Math.hypot(vx, vy);
    const kipp = Math.min(0.5, v / 3000), m = v > 1 ? mulM(dreh(-vy / v, vx / v, 0, kipp), liegt.m) : liegt.m;
    zeige({ t: 0, x, y, h, m });
    hand = { x, y, h, m, vx, vy };
  }
  const mulM = (a: M3, b: M3): M3 => [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8]];
  function weiter(e: PointerEvent) {
    if (!zieht || e.pointerId !== zeiger || !flaeche) return;
    const r = flaeche.getBoundingClientRect();
    for (const q of (typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : []).concat(e)) {
      const x = Math.max(kante / 2, Math.min(r.width - kante / 2, q.clientX - r.left + griff.dx)), y = Math.max(kante / 2, Math.min(r.height - kante / 2, q.clientY - r.top + griff.dy));
      proben.push({ t: q.timeStamp, x, y });
    }
    while (proben.length > 2 && e.timeStamp - proben[0]!.t > 90) proben.shift();
    const a = proben[0]!, b = proben.at(-1)!, dt = Math.max(8, b.t - a.t) / 1000;
    halten(b.x, b.y, (b.x - a.x) / dt, (b.y - a.y) / dt);
  }
  function hoch(e: PointerEvent) {
    if (!zieht || e.pointerId !== zeiger) return;
    zieht = false;
    const a = proben[0]!, b = proben.at(-1)!, dt = Math.max(8, b.t - a.t) / 1000, still = e.timeStamp - b.t > 90;
    if (hand) { hand.vx = still ? 0 : (b.x - a.x) / dt; hand.vy = still ? 0 : (b.y - a.y) / dt; }
    onwurf?.();
  }
</script>

<div class="wurfflaeche" class:greifbar bind:this={flaeche} aria-hidden="true" style:visibility={sichtbar ? 'visible' : 'hidden'}
  onpointerdown={runter} onpointermove={weiter} onpointerup={hoch} onpointercancel={hoch} style:--k="{kante}px" style:--wf={farbe} style:--wa={augenFarbe}>
  <div class="schatten" bind:this={schatten}></div>
  <div class="wuerfel" bind:this={wuerfel}>
    <!-- Kern: füllt die Lücken an den abgerundeten Kanten -->
    <i class="kern" style="transform: rotateY(90deg)"></i><i class="kern" style="transform: rotateX(90deg)"></i><i class="kern"></i>
    {#each [1, 2, 3, 4, 5, 6] as f (f)}
      <div class="seite" style:transform="{LAGE[f]} translateZ(calc(var(--k) / 2))">
        {#each PUNKTE[f] ?? [] as [c, r], i (i)}<b style:grid-column={c + 1} style:grid-row={r + 1}></b>{/each}
        <div class="licht" bind:this={flaechen[f]}></div>
      </div>
    {/each}
  </div>
</div>

<style>
  .wurfflaeche { position: absolute; inset: 0; pointer-events: none; touch-action: none; perspective: 1100px; overflow: hidden; z-index: 2; }
  .wuerfel, .schatten { position: absolute; left: 0; top: 0; width: var(--k); height: var(--k); margin: calc(var(--k) / -2) 0 0 calc(var(--k) / -2); will-change: transform; }
  .wuerfel { transform-style: preserve-3d; }
  /* Nur der Würfel selbst fängt den Finger (die Fläche lässt Tippen aufs Brett durch) */
  .wurfflaeche.greifbar .wuerfel { pointer-events: auto; cursor: grab; }
  .schatten { border-radius: 26%; background: #000; transform-origin: center; filter: blur(calc(var(--k) * .07)); }
  .seite, .kern { position: absolute; inset: 0; backface-visibility: hidden; }
  .kern { background: var(--wf); backface-visibility: visible; filter: brightness(.82); }
  .seite { border-radius: 18%; background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--wf) 80%, #fff) 0, var(--wf) 55%, color-mix(in srgb, var(--wf) 88%, #000) 100%);
    display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); padding: 15%; box-sizing: border-box; overflow: hidden;
    box-shadow: inset 0 0 0 calc(var(--k) * .02) rgb(255 255 255 / .35), inset 0 0 calc(var(--k) * .12) rgb(0 0 0 / .25); }
  .seite b { width: 66%; aspect-ratio: 1; place-self: center; border-radius: 50%; background: radial-gradient(circle at 60% 65%, color-mix(in srgb, var(--wa) 70%, #fff) 0, var(--wa) 45%); box-shadow: inset 0 calc(var(--k) * .015) calc(var(--k) * .02) rgb(0 0 0 / .6); }
  .licht { position: absolute; inset: 0; background: #000; opacity: 0; border-radius: inherit; }
</style>
