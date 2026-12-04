<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Ziffernblock für Antworten: große Tasten, Löschen, OK; Tastatur geht auch (Ziffern, Rücktaste, Eingabe). -->
<script lang="ts">
  import { t } from '../texte';
  let { wert = $bindable(''), ok, max = 4, aktiv = true }: { wert?: string; ok: () => void; max?: number; aktiv?: boolean } = $props();
  const tippe = (z: string) => { if (aktiv && wert.length < max) wert += z; };
</script>

<svelte:window onkeydown={(e) => {
  if (!aktiv) return;
  if (/^[0-9]$/.test(e.key)) tippe(e.key);
  else if (e.key === 'Backspace') wert = wert.slice(0, -1);
  else if (e.key === 'Enter' && wert) { e.preventDefault(); ok(); }
}} />
<div class="block">
  {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as z (z)}<button class="taste" disabled={!aktiv} onclick={() => tippe(z)}>{z}</button>{/each}
  <button class="taste leise" disabled={!aktiv || !wert} aria-label={t('zahlen.loeschen')} onclick={() => (wert = wert.slice(0, -1))}>⌫</button>
  <button class="taste" disabled={!aktiv} onclick={() => tippe('0')}>0</button>
  <button class="taste ok" disabled={!aktiv || !wert} onclick={ok}>OK</button>
</div>

<style>
  .block { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--a2); width: min(100%, 360px); }
  .taste { min-height: 60px; font-size: 24px; font-weight: 600; border-radius: var(--r2); border: none; background: var(--flaeche); cursor: pointer; touch-action: manipulation; }
  .taste[disabled] { opacity: 0.4; cursor: default; }
  .ok { background: var(--akzent); color: var(--auf-akzent); }
</style>
