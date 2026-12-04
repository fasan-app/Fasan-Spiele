<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
</script>

<Messspiel spiel="ziele" massstab={{ einheit: 'ms', besser: 'kleiner' }} versuche={1}
  anleitung={t('mess.ziele.anleitung')}>
  {#snippet aufgabe(fertig)}<Lauf {fertig} />{/snippet}
</Messspiel>
