<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
  let stufe = $state(0);
</script>

<div class="stufe" role="radiogroup" aria-label="Buchstaben">
  {#each ['8 Buchstaben', '14 Buchstaben', 'Alle 26'] as t, i (i)}
    <button role="radio" aria-checked={stufe === i} class="option" onclick={() => (stufe = i)}>{t}</button>
  {/each}
</div>
{#key stufe}
<Messspiel spiel={`morse-${stufe}`} massstab={{ einheit: 'ms', besser: 'kleiner' }} versuche={10}
  anleitung="Ein Zeichen erscheint als Punkte und Striche und klingt als Ton. Tippe den passenden Buchstaben.">
  {#snippet aufgabe(fertig)}<Versuch {fertig} {stufe} />{/snippet}
</Messspiel>
{/key}

<style>
  .stufe { display: flex; flex-wrap: wrap; gap: var(--a2); margin-bottom: var(--a3); }
  .option { min-height: var(--ziel); padding: 0 var(--a4); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); cursor: pointer; }
  .option[aria-checked='true'] { border-color: var(--akzent); }
</style>
