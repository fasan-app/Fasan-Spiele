<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Reaktionszeit: fünf Versuche je Messung, Wert = Median in Millisekunden. -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Flaeche from './Flaeche.svelte';
</script>

<Messspiel spiel="reaktion" massstab={{ einheit: 'ms', besser: 'kleiner' }} versuche={5}
  anleitung="Tippe auf die Fläche, sobald sie die Farbe wechselt. Nicht vorher – das zählt als daneben.">
  {#snippet aufgabe(fertig: (w: number | null) => void)}<Flaeche {fertig} />{/snippet}
</Messspiel>
