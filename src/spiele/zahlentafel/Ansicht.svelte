<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Wahl from '../../ui/Wahl.svelte';
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
  let n = $state(5);
</script>

<Messspiel spiel={n === 5 ? 'zahlentafel' : `zahlentafel-${n}`} massstab={{ einheit: 's', besser: 'kleiner', nachkomma: 1 }} versuche={1}
  anleitung={t('mess.zahlentafel.anleitung', n * n)}>
  {#snippet optionen()}<Wahl titel={t('bloecke.groesse')} werte={[3, 4, 5, 6].map((k) => ({ wert: k, text: `${k}×${k}` }))} bind:wert={n} merke="wahl/zahlentafel" />{/snippet}
  {#snippet aufgabe(fertig)}<Lauf {fertig} {n} />{/snippet}
</Messspiel>

