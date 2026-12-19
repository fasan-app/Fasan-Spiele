<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – geworfener Würfel in 3D über einer Spielfläche (Sperrsteine; für jedes Würfelspiel nutzbar). Die Bahn kommt aus
     wuerfelwurf.ts (Flug, Aufschläge, Kippen über die Kante, Endlage = vorgegebene Augen). Abgespielt als eine Compositor-Animation je
     Teil (matrix3d), keine Neuzeichnung je Bild. Licht: Jede Fläche wird je nach Lage zum Licht (oben links) heller oder dunkler, der
     Schatten wird mit der Höhe größer, weicher und blasser. Ton und Vibration genau bei jedem Aufschlag. Liegt über der Fläche, fängt
     keine Eingaben ab. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { matrixCss, NORMALE, wurfBahn } from './wuerfelwurf';
  import { spieleKlang, vibriere } from './rueckmeldung';

  let { kante = 40, farbe = '#E9C48F', augenFarbe = '#2A180B' }: { kante?: number; farbe?: string; augenFarbe?: string } = $props();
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
    const b = wurfBahn(augen, kante, x0 * W, y0 * H, x1 * W, y1 * H);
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
    if (!wuerfel || !sichtbar) return;
    const a = flaeche!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out' });
    a.onfinish = () => { stopp(); sichtbar = false; };
  }
</script>

<div class="wurfflaeche" bind:this={flaeche} aria-hidden="true" style:visibility={sichtbar ? 'visible' : 'hidden'} style:--k="{kante}px" style:--wf={farbe} style:--wa={augenFarbe}>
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
  .wurfflaeche { position: absolute; inset: 0; pointer-events: none; perspective: 1100px; overflow: hidden; z-index: 2; }
  .wuerfel, .schatten { position: absolute; left: 0; top: 0; width: var(--k); height: var(--k); margin: calc(var(--k) / -2) 0 0 calc(var(--k) / -2); will-change: transform; }
  .wuerfel { transform-style: preserve-3d; }
  .schatten { border-radius: 26%; background: #000; transform-origin: center; filter: blur(calc(var(--k) * .07)); }
  .seite, .kern { position: absolute; inset: 0; backface-visibility: hidden; }
  .kern { background: var(--wf); backface-visibility: visible; filter: brightness(.82); }
  .seite { border-radius: 18%; background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--wf) 80%, #fff) 0, var(--wf) 55%, color-mix(in srgb, var(--wf) 88%, #000) 100%);
    display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); padding: 15%; box-sizing: border-box; overflow: hidden;
    box-shadow: inset 0 0 0 calc(var(--k) * .02) rgb(255 255 255 / .35), inset 0 0 calc(var(--k) * .12) rgb(0 0 0 / .25); }
  .seite b { width: 66%; aspect-ratio: 1; place-self: center; border-radius: 50%; background: radial-gradient(circle at 60% 65%, color-mix(in srgb, var(--wa) 70%, #fff) 0, var(--wa) 45%); box-shadow: inset 0 calc(var(--k) * .015) calc(var(--k) * .02) rgb(0 0 0 / .6); }
  .licht { position: absolute; inset: 0; background: #000; opacity: 0; border-radius: inherit; }
</style>
