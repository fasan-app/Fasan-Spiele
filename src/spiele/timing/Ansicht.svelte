<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Timing mit wählbarer Zielzeit (0,5 bis 10 s). Jede Zeit hat ihre eigene Bilanz. -->
<script lang="ts">
  import { format, t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
  const ZEITEN = [500, 1000, 2000, 5000, 10000];
  let ziel = $state(2000);
  const text = (ms: number) => `${format(ms / 1000)} s`;
</script>

<div class="stufe" role="radiogroup" aria-label={t('timing.zielzeit')}>
  {#each ZEITEN as z (z)}<button role="radio" aria-checked={ziel === z} class="option" onclick={() => (ziel = z)}>{text(z)}</button>{/each}
</div>
{#key ziel}
<Messspiel spiel={ziel === 2000 ? 'timing' : `timing-${ziel}`} massstab={{ einheit: 'msDaneben', besser: 'kleiner' }} versuche={5}
  anleitung={t('mess.timing.anleitung', text(ziel))}>
  {#snippet aufgabe(fertig)}<Versuch {fertig} {ziel} />{/snippet}
</Messspiel>
{/key}

<style>
  .stufe { display: flex; flex-wrap: wrap; gap: var(--a2); margin-bottom: var(--a3); }
  .option { min-height: var(--ziel); padding: 0 var(--a4); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); cursor: pointer; }
  .option[aria-checked='true'] { border-color: var(--akzent); }
</style>
