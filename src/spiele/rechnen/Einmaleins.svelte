<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
</script>

<Messspiel spiel="einmaleins" massstab={{ einheit: 's', besser: 'kleiner', nachkomma: 1 }} versuche={10}
  anleitung="Zehn Aufgaben aus dem kleinen Einmaleins. Gemessen wird, wie schnell du richtig antwortest.">
  {#snippet aufgabe(fertig)}<Versuch fertig={(w) => fertig(w == null ? w : w / 1000)} art="einmaleins" />{/snippet}
</Messspiel>
