<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
  let n = $state(5);
</script>

<div class="stufe" role="radiogroup" aria-label={t('bloecke.groesse')}>
  {#each [3, 4, 5, 6] as k (k)}<button role="radio" aria-checked={n === k} class="option" onclick={() => (n = k)}>{k}×{k}</button>{/each}
</div>
{#key n}
<Messspiel spiel={n === 5 ? 'zahlentafel' : `zahlentafel-${n}`} massstab={{ einheit: 's', besser: 'kleiner', nachkomma: 1 }} versuche={1}
  anleitung={t('mess.zahlentafel.anleitung', n * n)}>
  {#snippet aufgabe(fertig)}<Lauf {fertig} {n} />{/snippet}
</Messspiel>
{/key}

<style>
  .stufe { display: flex; flex-wrap: wrap; gap: var(--a2); margin-bottom: var(--a3); }
  .option { min-height: var(--ziel); padding: 0 var(--a4); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); cursor: pointer; }
  .option[aria-checked='true'] { border-color: var(--akzent); }
</style>
