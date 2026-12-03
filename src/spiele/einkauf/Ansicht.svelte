<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
</script>

<Messspiel spiel="einkauf" massstab={{ einheit: 'von 8', besser: 'groesser' }} versuche={1}
  anleitung="Du siehst 20 Sekunden lang eine Einkaufsliste mit 8 Dingen. Danach wählst du sie aus 16 Dingen heraus. Falsche Wahl zieht einen Punkt ab.">
  {#snippet aufgabe(fertig)}<Lauf {fertig} />{/snippet}
</Messspiel>
