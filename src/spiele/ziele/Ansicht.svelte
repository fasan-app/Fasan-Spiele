<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
</script>

<Messspiel spiel="ziele" massstab={{ einheit: 'ms', besser: 'kleiner' }} versuche={1}
  anleitung="Tippe die Kreise so schnell wie möglich an. Sie erscheinen an wechselnden Stellen und werden kleiner und größer.">
  {#snippet aufgabe(fertig)}<Lauf {fertig} />{/snippet}
</Messspiel>
