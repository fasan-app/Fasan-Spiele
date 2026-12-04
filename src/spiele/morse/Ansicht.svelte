<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
  let stufe = $state(0);
</script>

<div class="stufe" role="radiogroup" aria-label={t('gr.buchstaben')}>
  {#each [t('morse.acht'), t('morse.vierzehn'), t('morse.alle')] as name, i (i)}
    <button role="radio" aria-checked={stufe === i} class="option" onclick={() => (stufe = i)}>{name}</button>
  {/each}
</div>
{#key stufe}
<Messspiel spiel={`morse-${stufe}`} massstab={{ einheit: 'ms', besser: 'kleiner' }} versuche={10}
  anleitung={t('mess.morse.anleitung')}>
  {#snippet aufgabe(fertig)}<Versuch {fertig} {stufe} />{/snippet}
</Messspiel>
{/key}

<style>
  .stufe { display: flex; flex-wrap: wrap; gap: var(--a2); margin-bottom: var(--a3); }
  .option { min-height: var(--ziel); padding: 0 var(--a4); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); cursor: pointer; }
  .option[aria-checked='true'] { border-color: var(--akzent); }
</style>
