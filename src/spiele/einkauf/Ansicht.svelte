<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
</script>

<Messspiel spiel="einkauf" massstab={{ einheit: 'von8', besser: 'groesser' }} versuche={1}
  anleitung={t('mess.einkauf.anleitung')}>
  {#snippet aufgabe(fertig)}<Lauf {fertig} />{/snippet}
</Messspiel>
