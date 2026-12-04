<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
  let n = $state(2);
</script>

<div class="stufe" role="radiogroup" aria-label={t('nback.wieVieleZurueck')}>
  {#each [1, 2, 3] as k (k)}<button role="radio" aria-checked={n === k} class="option" onclick={() => (n = k)}>{t('nback.zurueck', k)}</button>{/each}
</div>
{#key n}
<Messspiel spiel={`nback-${n}`} massstab={{ einheit: 'prozentRichtig', besser: 'groesser' }} versuche={1}
  anleitung={n === 1 ? t('mess.nback.anleitung1') : t('mess.nback.anleitung', n)}>
  {#snippet aufgabe(fertig)}<Lauf {fertig} {n} />{/snippet}
</Messspiel>
{/key}

<style>
  .stufe { display: flex; flex-wrap: wrap; gap: var(--a2); margin-bottom: var(--a3); }
  .option { min-height: var(--ziel); padding: 0 var(--a4); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); cursor: pointer; }
  .option[aria-checked='true'] { border-color: var(--akzent); }
</style>
