<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Glücksrad: das Rad selbst. Das Zielfeld steht vor dem Drehen fest (Krypto-Zufall, siehe Ansicht); der Schwung
     der Wischgeste ändert nur, wie viele Runden es dreht. Stifte klicken hörbar und fühlbar, das Rad rollt wie mit Reibung aus. -->
<script lang="ts">
  import type { Feld } from './regeln';
  import { melde, spieleKlang } from '../../ui/rueckmeldung';
  import { t } from '../../texte';
  import { still } from '../../ui/effekte';
  import { bahnZu, TAKT } from './physik';
  const ZUNGE_GRAD = 0.72; // sichtbarer Zeigerausschlag je Rechen-Grad der Zunge

  let { felder, wartet = false, onschwung }: { felder: Feld[]; wartet?: boolean; onschwung?: (schwung: number) => void } = $props();
  const FARBEN = ['#E5484D', '#F28C28', '#E9B23C', '#2BB673', '#14B8A6', '#3B82F6', '#6366F1', '#A855F7', '#EC4899'];
  // Leistung (Nutzer 05.12.: „hängt beim Drehen“): Früher zeichnete Svelte jedes Bild das ganze SVG neu, unter einem Schatten-Filter.
  // Jetzt dreht nur die Scheibe als eigene Ebene per Web Animations API im Compositor; Rahmen, Glanz, Nabe und Zeiger liegen still
  // darüber, der Schatten ist ein fester box-shadow. Klicks der Stifte rechnen den Winkel aus der Zeit, ohne das DOM anzufassen.
  let winkel = 0, dreht = $state(false);
  let scheibe: HTMLDivElement | undefined = $state(), zeiger: HTMLDivElement | undefined = $state();
  const seg = $derived(360 / felder.length);
  const R = 188;

  /**
   * Dreht so, dass der Zeiger oben auf Feld „ziel“ zeigt. Die Bahn kommt aus der Physik (physik.ts): Reibung, Stifte, Zunge an der Feder.
   * Sie ist vorab gerechnet und endet im Zielfeld; hier wird sie nur abgespielt (Scheibe und Zunge als Compositor-Animation),
   * Klang und Haptik folgen der echten Radgeschwindigkeit beim jeweiligen Anschlag.
   */
  export function drehen(ziel: number, schwung = 1): Promise<void> {
    if (!scheibe) return Promise.resolve();
    dreht = true;
    const bahn = bahnZu(felder.length, ziel, winkel, 650 + Math.min(1, Math.max(0, schwung) / 2) * 800);
    const n = bahn.winkel.length, dauerMs = (n - 1) / TAKT * 1000;
    const kw: Keyframe[] = [], kz: Keyframe[] = [];
    for (let i = 0; i < n; i++) {
      const offset = i / (n - 1);
      kw.push({ offset, transform: `rotate(${bahn.winkel[i]}deg)` });
      kz.push({ offset, transform: `rotate(${-bahn.zunge[i]! * ZUNGE_GRAD}deg)` });
    }
    const opt = { duration: still() ? Math.min(dauerMs, 1200) : dauerMs, easing: 'linear', fill: 'forwards' as const };
    const aw = scheibe.animate(kw, opt), az = zeiger?.animate(kz, opt), t0 = performance.now();
    let k = 0, aktiv = true;
    const horch = () => {
      if (!aktiv) return;
      const t = (performance.now() - t0) / 1000;
      while (k < bahn.anschlaege.length && bahn.anschlaege[k]!.t <= t) {
        const v = Math.abs(bahn.anschlaege[k]!.v);
        // schnell: leise, hell, dicht; langsam: laut, dumpf, einzeln – wie ein echtes Rad. Haptik nur, wenn einzelne Schläge spürbar sind
        spieleKlang('stift', Math.min(1, 0.35 + 480 / (v + 300)), Math.max(0.8, Math.min(1.5, 1.5 - v / 2200)));
        if (v < 420) melde('tick');
        k++;
      }
      requestAnimationFrame(horch);
    };
    requestAnimationFrame(horch);
    return aw.finished.then(() => {
      aktiv = false; winkel = bahn.ende % 360;
      try { aw.commitStyles(); aw.cancel(); az?.cancel(); } catch { /* Element weg */ }
      scheibe!.style.transform = `rotate(${winkel}deg)`; dreht = false;
    }, () => { aktiv = false; dreht = false; });
  }

  let wisch: { x: number; y: number; t: number } | null = null;
  function runter(e: PointerEvent) { if (wartet) wisch = { x: e.clientX, y: e.clientY, t: e.timeStamp }; }
  function hoch(e: PointerEvent) {
    if (!wisch || !wartet || dreht) return;
    const d = Math.hypot(e.clientX - wisch.x, e.clientY - wisch.y), v = d / Math.max(16, e.timeStamp - wisch.t);
    wisch = null; onschwung?.(d < 10 ? 1 : v);
  }
  const pfad = (i: number) => {
    const a0 = (i * seg - 90) * Math.PI / 180, a1 = ((i + 1) * seg - 90) * Math.PI / 180;
    return `M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 0 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`;
  };
  const farbe = (f: Feld, i: number) => (f.t === 'bankrott' ? '#111111' : f.t === 'aussetzen' ? '#F4F2EE' : f.t === 'joker' ? '#E9B23C' : FARBEN[i % FARBEN.length]!);
  const schrift = (f: Feld, i: number) => (f.t === 'aussetzen' || f.t === 'joker' || (f.t === 'geld' && FARBEN[i % FARBEN.length] === '#E9B23C') ? '#1B1B1A' : '#FFFFFF');
  const text = (f: Feld) => (f.t === 'geld' ? String(f.betrag) : t(`gr.feld.${f.t}`).toLocaleUpperCase());
</script>

<div class="rad spielflaeche" class:wartet role="button" tabindex={wartet ? 0 : -1} aria-label={t('gr.drehen')} aria-disabled={!wartet}
  onpointerdown={runter} onpointerup={hoch} onkeydown={(e) => { if (wartet && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); onschwung?.(1); } }}>
  <svg class="lage" viewBox="-205 -218 410 428" aria-hidden="true"><circle r="202" fill="#2A2118" /><circle r="196" fill="#E9B23C" /></svg>
  <div class="scheibe" bind:this={scheibe}>
    <svg viewBox="-205 -218 410 428" aria-hidden="true">
      {#each felder as f, i (i)}
        <path d={pfad(i)} fill={farbe(f, i)} stroke="#2A2118" stroke-width="1.5" />
        <text transform="rotate({i * seg + seg / 2}) translate(0 -{R - 10}) rotate(90)" text-anchor="start" dominant-baseline="central"
          font-size={f.t === 'geld' ? 19 : 11.5} font-weight="900" letter-spacing={f.t === 'geld' ? 0 : 0.5} fill={schrift(f, i)}>{text(f)}</text>
      {/each}
      {#each felder as _, i (i)}<circle cx={(R + 2) * Math.cos((i * seg - 90) * Math.PI / 180)} cy={(R + 2) * Math.sin((i * seg - 90) * Math.PI / 180)} r="3.4" fill="#FFF6D8" stroke="#2A2118" stroke-width="1" />{/each}
    </svg>
  </div>
  <svg class="lage" viewBox="-205 -218 410 428" aria-hidden="true">
    <defs><radialGradient id="radglanz"><stop offset="0" stop-color="#fff" stop-opacity=".3" /><stop offset=".55" stop-color="#fff" stop-opacity="0" /></radialGradient></defs>
    <circle r={R} fill="url(#radglanz)" />
    <circle r="34" fill="#2A2118" /><circle r="28" fill="#E9B23C" /><circle r="10" fill="#2A2118" />
  </svg>
  <!-- Zeiger als eigene Ebene: wippt bei jedem Stift (Feder), Drehpunkt oben -->
  <div class="zeiger" bind:this={zeiger}>
    <svg viewBox="-205 -218 410 428" aria-hidden="true"><path d="M-17 -216 L17 -216 L0 -176 Z" fill="#F4F2EE" stroke="#2A2118" stroke-width="3.5" stroke-linejoin="round" /></svg>
  </div>
</div>

<style>
  .rad { position: relative; width: min(86vw, 58dvh, 440px); aspect-ratio: 410 / 428; touch-action: none; }
  .rad.wartet { cursor: grab; }
  .rad svg { width: 100%; height: 100%; display: block; }
  .lage, .scheibe, .zeiger { position: absolute; inset: 0; }
  /* fester Schatten unter dem Rad (wird nie neu gezeichnet): Kreis an der Lage des Rahmens */
  .rad::before { content: ''; position: absolute; left: 1.5%; right: 1.5%; top: 2.3%; aspect-ratio: 1; border-radius: 50%;
    box-shadow: 0 16px 28px rgb(0 0 0 / .35); }
  /* Drehpunkt der Scheibe = Radmitte: im viewBox (-205 -218 410 428) liegt (0,0) bei 50 % / 50,9 % */
  .scheibe { transform-origin: 50% 50.93%; will-change: transform; }
  .zeiger { transform-origin: 50% 1%; pointer-events: none; }
</style>
