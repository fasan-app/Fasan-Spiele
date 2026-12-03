<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
</script>

<Messspiel spiel="farbwort" massstab={{ einheit: 'ms', besser: 'kleiner' }} versuche={12}
  anleitung="Tippe die Farbe, in der das Wort geschrieben ist – nicht das, was dasteht. Dieses Spiel braucht Farbsehen.">
  {#snippet aufgabe(fertig)}<Versuch {fertig} />{/snippet}
</Messspiel>
