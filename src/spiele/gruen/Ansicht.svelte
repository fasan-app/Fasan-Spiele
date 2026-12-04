<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Nur bei Grün: Reaktion plus Zurückhalten. Wert = Median der Reaktionszeit bei Grün; Fehler bei Rot zählen als daneben. -->
<script lang="ts">
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
</script>

<Messspiel spiel="gruen" massstab={{ einheit: 'ms', besser: 'kleiner' }} versuche={8}
  anleitung={t('mess.gruen.anleitung')}>
  {#snippet aufgabe(fertig)}<Versuch {fertig} />{/snippet}
</Messspiel>
