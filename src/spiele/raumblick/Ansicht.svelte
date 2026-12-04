<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Raumblick: räumliches Vorstellen in zwei Arten (Figuren drehen, Ansichten erkennen), je Leicht/Schwer, mit Vortest,
     Training, Nachtest und Bilanz. Angelehnt an anerkannte Testaufgaben, eigene Figuren. -->
<script lang="ts">
  import { t } from '../../texte';
  import Messspiel from '../../ui/Messspiel.svelte';
  import Aufgabe from './Aufgabe.svelte';
  let art: 'drehen' | 'ansicht' = $state('drehen'), schwer = $state(false);
</script>

<div class="stufe" role="radiogroup" aria-label={t('raumblick.aufgabenart')}>
  <button role="radio" aria-checked={art === 'drehen'} class="option" onclick={() => (art = 'drehen')}>{t('raumblick.figurenDrehen')}</button>
  <button role="radio" aria-checked={art === 'ansicht'} class="option" onclick={() => (art = 'ansicht')}>{t('raumblick.ansichtenErkennen')}</button>
  <button role="switch" aria-checked={schwer} class="option" onclick={() => (schwer = !schwer)}>{t(schwer ? 'arcade.opt.schwer' : 'arcade.opt.leicht')}</button>
</div>
{#key `${art}-${schwer}`}
<Messspiel spiel={`raumblick-${art}-${schwer ? 's' : 'l'}`} massstab={{ einheit: 'msJeAufgabe', besser: 'kleiner' }} versuche={8}
  anleitung={t(art === 'drehen' ? 'mess.raumblick.drehen' : 'mess.raumblick.ansicht')} platzFuer={[t('mess.raumblick.drehen'), t('mess.raumblick.ansicht')]}>
  {#snippet aufgabe(fertig)}<Aufgabe {fertig} {art} {schwer} />{/snippet}
</Messspiel>
{/key}

<style>
  .stufe { display: flex; flex-wrap: wrap; gap: var(--a2); margin-bottom: var(--a3); }
  .option { min-height: var(--ziel); padding: 0 var(--a4); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); cursor: pointer; }
  .option[aria-checked='true'] { border-color: var(--akzent); }
</style>
