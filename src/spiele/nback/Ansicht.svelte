<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
  let n = $state(2);
</script>

<div class="stufe" role="radiogroup" aria-label="Wie viele zurück">
  {#each [1, 2, 3] as k (k)}<button role="radio" aria-checked={n === k} class="option" onclick={() => (n = k)}>{k} zurück</button>{/each}
</div>
{#key n}
<Messspiel spiel={`nback-${n}`} massstab={{ einheit: '% richtig', besser: 'groesser' }} versuche={1}
  anleitung={`Buchstaben erscheinen nacheinander. Tippe „Gleich“, wenn ein Buchstabe derselbe ist wie ${n === 1 ? 'der direkt davor' : `${n} Buchstaben vorher`}. Sonst nichts tun.`}>
  {#snippet aufgabe(fertig)}<Lauf {fertig} {n} />{/snippet}
</Messspiel>
{/key}

<style>
  .stufe { display: flex; flex-wrap: wrap; gap: var(--a2); margin-bottom: var(--a3); }
  .option { min-height: var(--ziel); padding: 0 var(--a4); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); cursor: pointer; }
  .option[aria-checked='true'] { border-color: var(--akzent); }
</style>
