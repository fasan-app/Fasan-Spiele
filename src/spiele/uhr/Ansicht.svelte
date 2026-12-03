<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
</script>

<Messspiel spiel="uhr" massstab={{ einheit: 'ms', besser: 'kleiner' }} versuche={8}
  anleitung="Lies die Zeigeruhr und tippe die passende Uhrzeit. Kurzer Zeiger: Stunden, langer farbiger Zeiger: Minuten.">
  {#snippet aufgabe(fertig)}<Versuch {fertig} />{/snippet}
</Messspiel>
