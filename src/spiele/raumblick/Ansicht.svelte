<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Raumblick: räumliches Vorstellen in zwei Arten (Figuren drehen, Ansichten erkennen), je Leicht/Schwer, mit Vortest,
     Training, Nachtest und Bilanz. Angelehnt an anerkannte Testaufgaben, eigene Figuren. -->
<script lang="ts">
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Aufgabe from './Aufgabe.svelte';
  let art: 'drehen' | 'ansicht' = $state('drehen'), schwer = $state(false);
</script>

<Messspiel spiel={`raumblick-${art}-${schwer ? 's' : 'l'}`} massstab={{ einheit: 'msJeAufgabe', besser: 'kleiner' }} versuche={8}
  anleitung={t(art === 'drehen' ? 'mess.raumblick.drehen' : 'mess.raumblick.ansicht')} platzFuer={[t('mess.raumblick.drehen'), t('mess.raumblick.ansicht')]}>
  {#snippet optionen()}
    <Wahl titel={t('raumblick.aufgabenart')} werte={[{ wert: 'drehen' as const, text: t('raumblick.figurenDrehen') }, { wert: 'ansicht' as const, text: t('raumblick.ansichtenErkennen') }]} bind:wert={art} merke="wahl/raumblick-art" />
    <Wahl titel={t('vorschalt.staerke')} werte={[{ wert: false, text: t('arcade.opt.leicht') }, { wert: true, text: t('arcade.opt.schwer') }]} bind:wert={schwer} merke="wahl/raumblick-schwer" />
  {/snippet}
  {#snippet aufgabe(fertig)}<Aufgabe {fertig} {art} {schwer} />{/snippet}
</Messspiel>

