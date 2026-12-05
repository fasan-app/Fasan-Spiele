<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Seite „Profil“ (#/profil): Profil anlegen oder anmelden; mit Profil: Name und Farbe ändern, die 12 Wörter erneut
     zeigen (nur auf Tipp), Relays einstellen. Aufbau wie Einstellungen (ein Rahmen, Karten, 8 px innen, 16 px zwischen Gruppen). -->
<script lang="ts">
  import { onMount } from 'svelte';
  import VollbildKnopf from '../../ui/VollbildKnopf.svelte';
  import { t } from '../../texte';
  import { SPIELFARBEN } from '../../spiele/farben';
  import { netz, kontoNeuLesen, profilAendern, relaysAendern, woerterHolen } from './netz.svelte';
  import ProfilForm from './ProfilForm.svelte';
  import Woerter from './Woerter.svelte';
  import Marke from './Marke.svelte';

  let geladen = $state(false);
  let name = $state(''), farbe = $state(0), gespeichert = $state(false);
  let zeigen = $state<string | null>(null);
  let relayText = $state(''), relayFehler = $state('');
  let neuName = $state(''), formAktiv = $state(false);

  onMount(async () => { await kontoNeuLesen(); formAktiv = !netz.konto?.angemeldet; geladen = true; });
  $effect(() => { if (netz.konto?.angemeldet) { name = netz.konto.name; farbe = netz.konto.farbe; } });
  $effect(() => { relayText = netz.relays.join('\n'); });

  async function speichern() { await profilAendern(name.trim() || t('profil.standardName'), farbe); gespeichert = true; setTimeout(() => (gespeichert = false), 2500); }
  async function woerterToggle() { zeigen = zeigen === null ? ((await woerterHolen()) ?? '') : null; }
  async function relaysSpeichern(zeilen: string[] | null) {
    const r = await relaysAendern(zeilen);
    if (r.ok) relayFehler = '';
    else relayFehler = r.grund === 'leer' ? t('profil.relaysLeer') : r.grund === 'zu-viele' ? t('profil.relaysZuViele') : r.grund === 'unsicher' ? t('profil.relaysUnsicher', r.zeile) : t('profil.relaysUngueltig', r.zeile);
  }
</script>

<main>
  <header>
    <a class="knopf leise klein" href="#/">‹ {t('app.zurueck')}</a>
    <h1>{t('profil.titel')}</h1>
    <VollbildKnopf />
  </header>

  {#if geladen}
    {#if netz.konto?.angemeldet && !formAktiv}
      <section class="karte">
        <label class="feld"><span>{t('profil.name')}</span><input type="text" bind:value={name} maxlength="40" autocomplete="nickname" /></label>
        <div class="feld"><span id="pr-farbe">{t('profil.farbe')}</span>
          <div class="farben" role="radiogroup" aria-labelledby="pr-farbe">
            {#each SPIELFARBEN as _, i (i)}
              <button type="button" role="radio" aria-checked={farbe === i} aria-label={t('profil.farbeN', i + 1)} class:an={farbe === i} onclick={() => (farbe = i)}><Marke farbe={i} /></button>
            {/each}
          </div>
        </div>
        <div class="reihe"><button class="knopf" onclick={speichern}>{t('profil.speichern')}</button><span class="leise klein" role="status">{gespeichert ? t('profil.gespeichert') : ''}</span></div>
      </section>

      <section class="karte">
        {#if zeigen === null}
          <button class="knopf leise" onclick={woerterToggle}>{t('profil.woerterZeigen')}</button>
        {:else if zeigen}
          <Woerter woerter={zeigen} />
          <button class="knopf leise" onclick={woerterToggle}>{t('profil.woerterVerbergen')}</button>
        {:else}
          <p class="leise">{t('profil.woerterLeer')}</p>
          <button class="knopf leise" onclick={woerterToggle}>{t('profil.woerterVerbergen')}</button>
        {/if}
      </section>
    {:else}
      <section class="karte">
        <h2>{t('profil.neuTitel')}</h2>
        <p class="leise">{t('profil.neuText')}</p>
        <ProfilForm bind:nameFeld={neuName} fertig={() => (formAktiv = false)} />
      </section>
    {/if}

    <section class="karte">
      <h2>{t('profil.relays')}</h2>
      <p class="leise klein">{t('profil.relaysText')}</p>
      <textarea rows="4" bind:value={relayText} spellcheck="false" autocapitalize="none" aria-label={t('profil.relays')}></textarea>
      <p class="fehler klein" role="status">{relayFehler}</p>
      <div class="reihe">
        <button class="knopf" onclick={() => relaysSpeichern(relayText.split('\n'))}>{t('profil.speichern')}</button>
        <button class="knopf leise" disabled={!netz.eigeneRelays} onclick={() => relaysSpeichern(null)}>{t('profil.relaysStandard')}</button>
      </div>
    </section>
  {/if}
</main>

<style>
  main { max-width: 720px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); display: grid; gap: var(--a4); align-content: start; }
  header { display: flex; align-items: center; gap: var(--a3); }
  h1 { font-size: 20px; margin: 0; flex: 1; }
  h2 { font-size: 17px; margin: 0 0 var(--a2); }
  section { display: grid; gap: var(--a3); }
  p { margin: 0; line-height: 1.45; }
  .klein { font-size: 14px; }
  .feld { display: grid; gap: var(--a2); }
  .feld > span { font-size: 15px; font-weight: 600; color: var(--leise); }
  input, textarea { font: inherit; font-size: 16px; min-height: var(--ziel); padding: 0 var(--a3); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); width: 100%; box-sizing: border-box; }
  textarea { padding: var(--a2) var(--a3); resize: none; font-size: 14px; }
  .farben { display: flex; gap: var(--a2); flex-wrap: wrap; }
  .farben button { width: var(--ziel); height: var(--ziel); border-radius: 50%; border: 2px solid var(--linie); background: var(--flaeche); display: grid; place-items: center; cursor: pointer; padding: 0; }
  .farben button.an { border-color: var(--akzent); box-shadow: 0 0 0 2px var(--akzent); }
  .reihe { display: flex; gap: var(--a3); align-items: center; flex-wrap: wrap; }
  .fehler { color: var(--schlecht); min-height: 20px; }
</style>
