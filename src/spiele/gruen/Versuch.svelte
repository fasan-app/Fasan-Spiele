<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Nur bei Grün (Go/No-Go): Nach zufälliger Wartezeit erscheint ein Kreis. Grün (Kreis) → so schnell wie möglich tippen.
     Rot (Quadrat) → nicht tippen, 1 s aushalten. Farbe und Form unterscheiden sich, damit es auch ohne Farbsehen geht. -->
<script lang="ts">
  import { t } from '../../texte';
  import { onDestroy } from 'svelte';
  import { Strom } from '../../kern/zufall';
  let { fertig }: { fertig: (w: number | null | undefined) => void } = $props();
  const st = Strom.frisch();
  const los = st.bruch() < 0.7;
  let zeig = $state(false), falsch = $state(false), t0 = 0, gemeldet = false;
  let aus: ReturnType<typeof setTimeout> | undefined;
  const uhr = setTimeout(() => {
    zeig = true;
    requestAnimationFrame((ts) => { t0 = ts; });
    if (!los) aus = setTimeout(() => melden(undefined), 1000);
  }, 1200 + st.bruch() * 2000);
  onDestroy(() => { clearTimeout(uhr); clearTimeout(aus); });
  function melden(w: number | null | undefined) { if (gemeldet) return; gemeldet = true; fertig(w); }
  function tippen(ts: number) {
    if (gemeldet) return;
    if (!zeig || !los) { clearTimeout(uhr); clearTimeout(aus); falsch = true; gemeldet = true; setTimeout(() => fertig(null), 700); return; }
    if (t0) melden(Math.round(ts - t0));
  }
</script>

<button class="feld" onpointerdown={(e) => tippen(e.timeStamp)}
  onkeydown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tippen(e.timeStamp); } }}>
  {#if falsch}<span class="text">{t(zeig ? 'gruen.beiRot' : 'gruen.zuFrueh')}</span>
  {:else if zeig}<span class={los ? 'kreis' : 'quadrat'} aria-label={t(los ? 'geste.gruenTippen' : 'geste.rotNichtTippen')}></span>
  {:else}<span class="text leise">{t('gruen.warten')}</span>{/if}
</button>

<style>
  .feld { flex: 1; min-height: 50vh; width: 100%; border: none; border-radius: var(--r3); background: var(--flaeche2); cursor: pointer;
    display: grid; place-items: center; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
  .kreis { width: 160px; height: 160px; border-radius: 50%; background: #009E73; }
  .quadrat { width: 150px; height: 150px; background: #D55E00; }
  .text { font-size: 26px; font-weight: 700; }
</style>
