<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Weg #/raum/<Code> (Einladungslink): liest den Link nur auf diesem Gerät, fragt vor dem Beitritt, legt bei Bedarf
     zuerst das Profil an und öffnet dann den Raum. Der Code steht im Teil nach „#“ und geht nie an einen Server. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import VollbildKnopf from '../../ui/VollbildKnopf.svelte';
  import { t } from '../../texte';
  import { netzText } from '../../netz/texte';
  import { einladungLesen } from '../../netz/raum';
  import { finde } from '../../spiele/katalog';
  import { netz, kontoNeuLesen, raumBeitreten } from './netz.svelte';
  import ProfilForm from './ProfilForm.svelte';

  let { code }: { code: string } = $props();
  // Der Weg wird je Code neu erzeugt ({#key} in App): der Code gilt für die ganze Lebenszeit
  // svelte-ignore state_referenced_locally
  const gelesen = einladungLesen(code);
  const spiel = $derived('raum' in gelesen ? finde(gelesen.raum.spiel) : undefined);
  let schritt = $state<'laedt' | 'profil' | 'frage'>('laedt');
  let nameFeld = $state(''), fehler = $state(''), arbeitet = $state(false);

  onMount(async () => { await kontoNeuLesen(); schritt = netz.konto?.angemeldet ? 'frage' : 'profil'; });
  async function beitreten() {
    if (arbeitet) return;
    arbeitet = true; fehler = '';
    try {
      const r = await raumBeitreten(code);
      if (!r.ok) fehler = netzText(r.grund); else location.replace(`#/online/${r.tag}`);
    } finally { arbeitet = false; }
  }
  const problem = $derived('problem' in gelesen ? netzText(gelesen.problem) : !spiel ? t('beitreten.keinSpiel') : !spiel.online ? t('beitreten.keinOnline') : '');
</script>

<main>
  <header>
    <a class="knopf leise klein" href="#/">‹ {t('app.zurueck')}</a>
    <h1>{t('beitreten.titel')}</h1>
    <VollbildKnopf />
  </header>
  <section class="karte">
    {#if problem}
      <p>{problem}</p>
      <a class="knopf" href="#/">{t('beitreten.zurStart')}</a>
    {:else if schritt === 'profil'}
      <p>{t('beitreten.text', spiel!.name)}</p>
      <p class="leise">{t('beitreten.profilErst')}</p>
      <ProfilForm bind:nameFeld fertig={() => (schritt = 'frage')} />
    {:else if schritt === 'frage'}
      <p>{t('beitreten.text', spiel!.name)}</p>
      <p class="leise klein">{t('online.privat')}</p>
      <button class="knopf" disabled={arbeitet} onclick={beitreten}>{arbeitet ? t('online.beitrittLaeuft') : t('beitreten.knopf')}</button>
      <p class="fehler" role="status">{fehler}</p>
    {/if}
  </section>
</main>

<style>
  main { max-width: 560px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); display: grid; gap: var(--a4); align-content: start; }
  header { display: flex; align-items: center; gap: var(--a3); }
  h1 { font-size: 20px; margin: 0; flex: 1; }
  section { display: grid; gap: var(--a3); }
  p { margin: 0; line-height: 1.45; }
  .klein { font-size: 14px; }
  .fehler { color: var(--schlecht); min-height: 20px; font-size: 14px; }
</style>
