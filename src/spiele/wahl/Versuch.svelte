<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Wahlreaktion: Ein Pfeil zeigt nach links oder rechts. Die passende Hälfte antippen (oder Pfeiltaste). Falsche Seite
     oder zu früh = daneben. -->
<script lang="ts">
  import { t } from '../../texte';
  import { onDestroy } from 'svelte';
  import { Strom } from '../../kern/zufall';
  let { fertig }: { fertig: (w: number | null | undefined) => void } = $props();
  const st = Strom.frisch();
  const rechts = st.bruch() < 0.5;
  let zeig = $state(false), falsch = $state(false), t0 = 0, gemeldet = false;
  const uhr = setTimeout(() => { zeig = true; requestAnimationFrame((ts) => { t0 = ts; }); }, 1000 + st.bruch() * 1800);
  onDestroy(() => clearTimeout(uhr));
  function wahl(r: boolean, ts: number) {
    if (gemeldet) return;
    gemeldet = true;
    if (!zeig || !t0 || r !== rechts) { clearTimeout(uhr); falsch = true; setTimeout(() => fertig(null), 700); return; }
    fertig(Math.round(ts - t0));
  }
  function taste(e: KeyboardEvent) {
    if (e.key === 'ArrowLeft') wahl(false, e.timeStamp); else if (e.key === 'ArrowRight') wahl(true, e.timeStamp);
  }
</script>

<svelte:window onkeydown={taste} />
<div class="feld">
  <button class="seite" aria-label={t('schlange.links')} onpointerdown={(e) => wahl(false, e.timeStamp)}></button>
  <button class="seite" aria-label={t('schlange.rechts')} onpointerdown={(e) => wahl(true, e.timeStamp)}></button>
  <div class="mitte" aria-live="assertive">
    {#if falsch}<span class="text">{t('buehne.daneben')}</span>{:else if zeig}<span class="pfeil">{rechts ? '→' : '←'}</span>{:else}<span class="text leise">{t('gruen.warten')}</span>{/if}
  </div>
</div>

<style>
  .feld { position: relative; flex: 1; min-height: 50vh; display: grid; grid-template-columns: 1fr 1fr; gap: var(--a2); }
  .seite { border: none; border-radius: var(--r3); background: var(--flaeche2); cursor: pointer; touch-action: manipulation; }
  .mitte { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
  .pfeil { font-size: 120px; font-weight: 800; color: var(--akzent); line-height: 1; }
  .text { font-size: 26px; font-weight: 700; }
</style>
