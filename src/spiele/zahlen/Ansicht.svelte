<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
</script>

<Messspiel spiel="zahlen" massstab={{ einheit: 'Ziffern', besser: 'groesser' }} versuche={1}
  anleitung="Ziffern erscheinen nacheinander. Gib sie danach in derselben Reihenfolge ein. Jede richtige Runde wird um eine Ziffer länger.">
  {#snippet aufgabe(fertig)}<Lauf {fertig} />{/snippet}
</Messspiel>
