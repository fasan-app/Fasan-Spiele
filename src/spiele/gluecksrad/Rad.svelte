<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Glücksrad: das Rad selbst. Das Zielfeld steht vor dem Drehen fest (Krypto-Zufall, siehe Ansicht); der Schwung
     der Wischgeste ändert nur, wie viele Runden es dreht. Stifte klicken hörbar und fühlbar, das Rad rollt wie mit Reibung aus. -->
<script lang="ts">
  import type { Feld } from './regeln';
  import { melde, spieleTon } from '../../ui/rueckmeldung';

  let { felder, wartet = false, onschwung }: { felder: Feld[]; wartet?: boolean; onschwung?: (schwung: number) => void } = $props();
  const FARBEN = ['#E5484D', '#F28C28', '#E9B23C', '#2BB673', '#14B8A6', '#3B82F6', '#6366F1', '#A855F7', '#EC4899'];
  let winkel = $state(0), dreht = $state(false);
  const seg = $derived(360 / felder.length);
  const R = 188;

  /** Dreht so, dass der Zeiger oben auf Feld „ziel“ zeigt (nie genau auf eine Kante). */
  export function drehen(ziel: number, schwung = 1, innen = 0): Promise<void> {
    return new Promise((fertig) => {
      dreht = true;
      const runden = 3 + Math.round(Math.min(4, Math.max(0, schwung) * 2));
      const versatz = Math.max(-0.38, Math.min(0.38, innen)) * seg;
      const zielWinkel = 360 - (ziel * seg + seg / 2 + versatz);
      const start = winkel, ende = start + runden * 360 + ((((zielWinkel - start) % 360) + 360) % 360);
      const dauer = 3600 + runden * 280, t0 = performance.now();
      let stift = Math.floor(start / seg);
      const lauf = (t: number) => {
        const u = Math.min(1, (t - t0) / dauer), e = 1 - (1 - u) ** 4;
        winkel = start + (ende - start) * e;
        const k = Math.floor(winkel / seg);
        if (k !== stift) { stift = k; spieleTon(1500, 0.015); if (u > 0.55) melde('tick'); }
        if (u < 1) requestAnimationFrame(lauf);
        else { winkel = ende % 360; dreht = false; fertig(); }
      };
      requestAnimationFrame(lauf);
    });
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
  const text = (f: Feld) => (f.t === 'geld' ? String(f.betrag) : f.t === 'bankrott' ? 'BANKROTT' : f.t === 'aussetzen' ? 'AUSSETZEN' : '★ JOKER');
</script>

<div class="rad spielflaeche" class:wartet role="button" tabindex={wartet ? 0 : -1} aria-label="Glücksrad drehen" aria-disabled={!wartet}
  onpointerdown={runter} onpointerup={hoch} onkeydown={(e) => { if (wartet && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); onschwung?.(1); } }}>
  <svg viewBox="-205 -218 410 428" aria-hidden="true">
    <defs><radialGradient id="radglanz"><stop offset="0" stop-color="#fff" stop-opacity=".3" /><stop offset=".55" stop-color="#fff" stop-opacity="0" /></radialGradient></defs>
    <circle r="202" fill="#2A2118" /><circle r="196" fill="#E9B23C" />
    <g style:transform="rotate({winkel}deg)">
      {#each felder as f, i (i)}
        <path d={pfad(i)} fill={farbe(f, i)} stroke="#2A2118" stroke-width="1.5" />
        <text transform="rotate({i * seg + seg / 2}) translate(0 -{R - 10}) rotate(90)" text-anchor="start" dominant-baseline="central"
          font-size={f.t === 'geld' ? 19 : 11.5} font-weight="900" letter-spacing={f.t === 'geld' ? 0 : 0.5} fill={schrift(f, i)}>{text(f)}</text>
      {/each}
      {#each felder as _, i (i)}<circle cx={(R + 2) * Math.cos((i * seg - 90) * Math.PI / 180)} cy={(R + 2) * Math.sin((i * seg - 90) * Math.PI / 180)} r="3.4" fill="#FFF6D8" stroke="#2A2118" stroke-width="1" />{/each}
    </g>
    <circle r={R} fill="url(#radglanz)" />
    <circle r="34" fill="#2A2118" /><circle r="28" fill="#E9B23C" /><circle r="10" fill="#2A2118" />
    <path d="M-17 -216 L17 -216 L0 -176 Z" fill="#F4F2EE" stroke="#2A2118" stroke-width="3.5" stroke-linejoin="round" />
  </svg>
</div>

<style>
  .rad { width: min(86vw, 58dvh, 440px); aspect-ratio: 410 / 428; touch-action: none; filter: drop-shadow(0 16px 28px rgb(0 0 0 / .35)); }
  .rad.wartet { cursor: grab; }
  .rad svg { width: 100%; height: 100%; display: block; }
</style>
