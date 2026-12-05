<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Wahl from '../../ui/Wahl.svelte';
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
  let n = $state(2);
</script>

<Messspiel spiel={`nback-${n}`} massstab={{ einheit: 'prozentRichtig', besser: 'groesser' }} versuche={1}
  anleitung={n === 1 ? t('mess.nback.anleitung1') : t('mess.nback.anleitung', n)}
  platzFuer={[t('mess.nback.anleitung1'), t('mess.nback.anleitung', 3)]}>
  {#snippet optionen()}<Wahl titel={t('nback.wieVieleZurueck')} werte={[1, 2, 3].map((k) => ({ wert: k, text: t('nback.zurueck', k) }))} bind:wert={n} merke="wahl/nback" />{/snippet}
  {#snippet aufgabe(fertig)}<Lauf {fertig} {n} />{/snippet}
</Messspiel>

