<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
</script>

<Messspiel spiel="leuchtfelder" massstab={{ einheit: 'Felder', besser: 'groesser' }} versuche={1}
  anleitung="Felder leuchten nacheinander auf. Tippe sie danach in derselben Reihenfolge an. Jede richtige Runde wird um ein Feld länger.">
  {#snippet aufgabe(fertig)}<Lauf {fertig} />{/snippet}
</Messspiel>
