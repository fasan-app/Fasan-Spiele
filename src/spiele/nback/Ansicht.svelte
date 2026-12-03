<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Lauf from './Lauf.svelte';
</script>

<Messspiel spiel="nback" massstab={{ einheit: '% richtig', besser: 'groesser' }} versuche={1}
  anleitung="Buchstaben erscheinen nacheinander. Tippe „Gleich“, wenn ein Buchstabe derselbe ist wie zwei Buchstaben vorher. Sonst nichts tun.">
  {#snippet aufgabe(fertig)}<Lauf {fertig} />{/snippet}
</Messspiel>
