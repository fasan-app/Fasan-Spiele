<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
</script>

<Messspiel spiel="tonfolge" massstab={{ einheit: 'Töne', besser: 'groesser' }} versuche={1}
  anleitung="Vier Felder spielen eine Folge aus Licht und Ton. Spiel sie nach. Jede Runde kommt ein Ton dazu.">
  {#snippet aufgabe(fertig)}<Lauf {fertig} />{/snippet}
</Messspiel>
