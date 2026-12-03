<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
</script>

<Messspiel spiel="timing" massstab={{ einheit: 'ms daneben', besser: 'kleiner' }} versuche={5}
  anleitung="Tippe einmal, zähle innerlich 2 Sekunden, tippe wieder. Je näher an 2,00 s, desto besser.">
  {#snippet aufgabe(fertig)}<Versuch {fertig} />{/snippet}
</Messspiel>
