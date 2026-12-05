<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Timing mit wählbarer Zielzeit (0,5 bis 10 s). Jede Zeit hat ihre eigene Bilanz. -->
<script lang="ts">
  import Wahl from '../../ui/Wahl.svelte';
  import { format, t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
  const ZEITEN = [500, 1000, 2000, 5000, 10000];
  let ziel = $state(2000);
  const text = (ms: number) => `${format(ms / 1000)} s`;
</script>

<Messspiel spiel={ziel === 2000 ? 'timing' : `timing-${ziel}`} massstab={{ einheit: 'msDaneben', besser: 'kleiner' }} versuche={5}
  anleitung={t('mess.timing.anleitung', text(ziel))}>
  {#snippet optionen()}<Wahl titel={t('timing.zielzeit')} werte={ZEITEN.map((z) => ({ wert: z, text: text(z) }))} bind:wert={ziel} merke="wahl/timing" />{/snippet}
  {#snippet aufgabe(fertig)}<Versuch {fertig} {ziel} />{/snippet}
</Messspiel>

