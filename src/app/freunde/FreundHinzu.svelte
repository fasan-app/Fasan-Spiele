<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Weg #/freund/<Code> (Freundeslink): zeigt, an wen die Anfrage ginge (Kennung), und sendet sie erst auf Tipp.
     Ohne Profil zuerst das Profil. Der Code steht nach „#“ und geht nie an einen Server. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import VollbildKnopf from '../../ui/VollbildKnopf.svelte';
  import { t, type Schluessel } from '../../texte';
  import { freundescodeLesen, kennung } from '../../freunde/code';
  import { netz, kontoNeuLesen } from '../netz/netz.svelte';
  import ProfilForm from '../netz/ProfilForm.svelte';
  import { bereit } from './freunde.svelte';

  let { code }: { code: string } = $props();
  // svelte-ignore state_referenced_locally
  const gelesen = freundescodeLesen(code);
  let schritt = $state<'laedt' | 'profil' | 'frage' | 'fertig'>('laedt'), nameFeld = $state(''), fehler = $state(''), arbeitet = $state(false);
  onMount(async () => { await kontoNeuLesen(); schritt = netz.konto?.angemeldet ? 'frage' : 'profil'; });
  async function senden() {
    if (arbeitet) return;
    arbeitet = true; fehler = '';
    try {
      const d = await bereit();
      const r = await d.anfrageAnCode(code);
      if (r.ok || r.grund === 'schon-gesendet' || r.grund === 'schon-freund') location.replace('#/freunde');
      else fehler = t(`freunde.fehler.${r.grund}` as Schluessel);
    } finally { arbeitet = false; }
  }
</script>

<main>
  <header>
    <a class="knopf leise klein" href="#/">‹ {t('app.zurueck')}</a>
    <h1>{t('freunde.code.titel')}</h1>
    <VollbildKnopf />
  </header>
  <section class="karte">
    {#if 'problem' in gelesen}
      <p>{t(`freunde.fehler.${gelesen.problem}` as Schluessel)}</p>
      <a class="knopf" href="#/freunde">{t('freunde.titel')}</a>
    {:else if schritt === 'profil'}
      <p class="leise">{t('freunde.code.profilErst')}</p>
      <ProfilForm bind:nameFeld fertig={() => (schritt = 'frage')} />
    {:else if schritt === 'frage'}
      <p>{t('freunde.code.text', kennung(gelesen.pub))}</p>
      <button class="knopf" disabled={arbeitet} onclick={senden}>{t('freunde.code.knopf')}</button>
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
  .fehler { color: var(--schlecht); min-height: 20px; font-size: 14px; }
</style>
