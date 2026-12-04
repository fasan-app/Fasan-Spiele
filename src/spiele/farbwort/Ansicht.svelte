<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
</script>

<Messspiel spiel="farbwort" massstab={{ einheit: 'ms', besser: 'kleiner' }} versuche={12}
  anleitung={t('mess.farbwort.anleitung')}>
  {#snippet aufgabe(fertig)}<Versuch {fertig} />{/snippet}
</Messspiel>
