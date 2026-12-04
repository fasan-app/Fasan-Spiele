<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Einkaufsliste: 8 Dinge 20 s lang ansehen, danach aus 16 die richtigen wählen. Wert = Treffer minus falsche Wahl
     (mind. 0). Eigene Wortliste. -->
<script lang="ts">
  import { t } from '../../texte';
  import { onDestroy } from 'svelte';
  import { Strom } from '../../kern/zufall';
  import { melde } from '../../ui/rueckmeldung';
  let { fertig }: { fertig: (w: number | null | undefined) => void } = $props();
  const DINGE = t('einkauf.dinge').split(', ');
  const st = Strom.frisch();
  const alle = st.mische(DINGE).slice(0, 16);
  const liste = alle.slice(0, 8);
  const auswahl = st.mische(alle);
  let phase: 'merken' | 'waehlen' = $state('merken'), rest = $state(20), gewaehlt: string[] = $state([]);
  const uhr = setInterval(() => { rest--; if (rest <= 0) { clearInterval(uhr); phase = 'waehlen'; } }, 1000);
  onDestroy(() => clearInterval(uhr));
  function umschalten(d: string) { melde('tick'); gewaehlt = gewaehlt.includes(d) ? gewaehlt.filter((x) => x !== d) : [...gewaehlt, d]; }
  function ok() { const tr = gewaehlt.filter((d) => liste.includes(d)).length; fertig(Math.max(0, tr - (gewaehlt.length - tr))); }
</script>

<div class="feld">
  {#if phase === 'merken'}
    <p class="leise">{t('einkauf.merken', rest)}</p>
    <ul class="liste">{#each liste as d (d)}<li>{d}</li>{/each}</ul>
    <button class="knopf leise" onclick={() => { clearInterval(uhr); phase = 'waehlen'; }}>{t('einkauf.ichHabeSie')}</button>
  {:else}
    <p class="leise">{t('einkauf.frage', gewaehlt.length)}</p>
    <div class="wahl">
      {#each auswahl as d (d)}<button class="ding" aria-pressed={gewaehlt.includes(d)} onclick={() => umschalten(d)}>{d}</button>{/each}
    </div>
    <button class="knopf" disabled={!gewaehlt.length} onclick={ok}>{t('allg.fertig')}</button>
  {/if}
</div>

<style>
  .feld { display: flex; flex-direction: column; align-items: center; gap: var(--a4); flex: 1; }
  .feld p { margin: 0; }
  .liste { list-style: none; margin: 0; padding: var(--a4); background: var(--flaeche); border-radius: var(--r3); width: min(100%, 360px);
    display: grid; grid-template-columns: 1fr 1fr; gap: var(--a2) var(--a4); font-size: 20px; font-weight: 600; }
  .wahl { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: var(--a2); width: 100%; }
  .ding { min-height: var(--ziel); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche); font-size: 16px; cursor: pointer; }
  .ding[aria-pressed='true'] { border-color: var(--akzent); background: color-mix(in srgb, var(--akzent) 15%, var(--flaeche)); font-weight: 700; }
</style>
