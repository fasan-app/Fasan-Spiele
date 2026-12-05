<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import Wahl from '../../ui/Wahl.svelte';
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Versuch from './Versuch.svelte';
  let stufe = $state(0);
</script>

<Messspiel spiel={`morse-${stufe}`} massstab={{ einheit: 'ms', besser: 'kleiner' }} versuche={10}
  anleitung={t('mess.morse.anleitung')}>
  {#snippet optionen()}<Wahl titel={t('gr.buchstaben')} werte={[t('morse.acht'), t('morse.vierzehn'), t('morse.alle')].map((text, i) => ({ wert: i, text }))} bind:wert={stufe} merke="wahl/morse" />{/snippet}
  {#snippet aufgabe(fertig)}<Versuch {fertig} {stufe} />{/snippet}
</Messspiel>

