<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
</script>

<Messspiel spiel="zahlentafel" massstab={{ einheit: 's', besser: 'kleiner', nachkomma: 1 }} versuche={1}
  anleitung="Tippe die Zahlen 1 bis 25 so schnell wie möglich der Reihe nach an. Die Uhr läuft ab der 1.">
  {#snippet aufgabe(fertig)}<Lauf {fertig} />{/snippet}
</Messspiel>
