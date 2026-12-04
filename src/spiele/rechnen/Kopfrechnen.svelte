<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
</script>

<Messspiel spiel="kopfrechnen" massstab={{ einheit: 's', besser: 'kleiner', nachkomma: 1 }} versuche={10}
  anleitung={t('mess.rechnen.anleitung')}>
  {#snippet aufgabe(fertig)}<Versuch fertig={(w) => fertig(w == null ? w : w / 1000)} art="kopfrechnen" />{/snippet}
</Messspiel>
