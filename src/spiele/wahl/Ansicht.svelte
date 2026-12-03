<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
</script>

<Messspiel spiel="wahl" massstab={{ einheit: 'ms', besser: 'kleiner' }} versuche={8}
  anleitung="Ein Pfeil zeigt nach links oder rechts. Tippe so schnell wie möglich auf die Seite, in die er zeigt.">
  {#snippet aufgabe(fertig)}<Versuch {fertig} />{/snippet}
</Messspiel>
