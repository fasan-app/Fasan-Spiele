<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
</script>

<Messspiel spiel="uhr" massstab={{ einheit: 'ms', besser: 'kleiner' }} versuche={8}
  anleitung={t('mess.uhr.anleitung')}>
  {#snippet aufgabe(fertig)}<Versuch {fertig} />{/snippet}
</Messspiel>
