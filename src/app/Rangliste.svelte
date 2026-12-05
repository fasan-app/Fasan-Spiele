<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Ranglisten (A31): Spiel und Regelsatz wählen, Ansicht Freunde / Mein Netz / Ich. Zeigt nur, was belegt ist; leere
     Zustände erklären das Prinzip. Der Abruf bei den Relays (lesend, mit Ersatz und Abgleich) läuft beim Öffnen und auf „Aktualisieren“;
     bis er fertig ist, steht die Liste vom Gerät schon da und ändert sich nur, wenn wirklich Neues kommt. -->
<script lang="ts">
  import Wahl from '../ui/Wahl.svelte';
  import RangTabelle from '../ui/RangTabelle.svelte';
  import { klasseText } from '../ui/rangtexte';
  import { RANG_SPIELE } from '../spiele/rangklassen';
  import { finde } from '../spiele/katalog';
  import { RATING } from '../kern/rangliste';
  import { rangAbrufen, rangDaten, rangFuer, type AbrufStand, type RangDaten } from './rangliste';
  import { netz } from './netz/netz.svelte';
  import { t } from '../texte';
  let { spiel: spiel0 = RANG_SPIELE[0]!.id, klasse: klasse0 = '', eingebettet = false }: { spiel?: string; klasse?: string; eingebettet?: boolean } = $props();
  // svelte-ignore state_referenced_locally
  let spiel = $state(RANG_SPIELE.some((s) => s.id === spiel0) ? spiel0 : RANG_SPIELE[0]!.id);
  const eintrag = $derived(RANG_SPIELE.find((s) => s.id === spiel)!);
  // svelte-ignore state_referenced_locally
  let klasseWahl = $state(klasse0);
  const klasse = $derived(eintrag.klassen.includes(klasseWahl) ? klasseWahl : eintrag.klassen[0]!);
  let ansicht = $state<'freunde' | 'netz' | 'ich'>('freunde');
  let daten: RangDaten | null = $state(null), geladen = $state(false), abruf = $state<AbrufStand | null>(null), holt = $state(false), offline = $state(false);
  const r = $derived(daten ? rangFuer(daten, spiel, klasse) : null);
  const zeilen = $derived(ansicht === 'freunde' ? r?.freunde.zeilen ?? [] : ansicht === 'netz' ? r?.netz.zeilen ?? [] : r?.ich.zeile ? [r.ich.zeile] : []);

  async function holen() {
    holt = true; offline = false;
    try {
      const a = await rangAbrufen();
      abruf = a; offline = !!a && a.gelesen === 0;
      daten = await rangDaten(true);
    } catch (e) { console.error(String((e as Error)?.stack ?? e)); offline = true; } finally { holt = false; }
  }
  void (async () => {
    try { daten = await rangDaten(); } catch { daten = null; }
    geladen = true;
    if (daten) void holen();
  })();
</script>

<main>
  {#if !eingebettet}<header><a class="knopf leise klein" href="#/">‹ {t('app.zurueck')}</a><h1>{t('rang.titel')}</h1></header>{/if}
  <p class="leise lead">{t('rang.lead')}</p>
  {#if geladen && !netz.konto?.angemeldet}
    <section class="karte"><p>{t('rang.kein.konto')}</p><a class="knopf" href="#/profil">{t('rang.zumProfil')}</a></section>
  {:else}
    <Wahl titel={t('rang.spiel')} werte={RANG_SPIELE.map((s) => ({ wert: s.id, text: finde(s.id)?.name ?? s.id }))} bind:wert={spiel} />
    {#if eintrag.klassen.length > 1}
      <Wahl titel={t('rang.regelsatz', '')} werte={eintrag.klassen.map((k) => ({ wert: k, text: klasseText(spiel, k) }))} wert={klasse} onwahl={(k) => (klasseWahl = k)} />
    {/if}
    <Wahl titel={t('rang.ansicht')} werte={[{ wert: 'freunde' as const, text: t('rang.ansicht.freunde') }, { wert: 'netz' as const, text: t('rang.ansicht.netz') }, { wert: 'ich' as const, text: t('rang.ansicht.ich') }]} bind:wert={ansicht} />
    <section class="karte">
      <h2>{t(`rang.ansicht.${ansicht}`)} · {t('rang.regelsatz', klasseText(spiel, klasse))}</h2>
      <p class="leise klein">{t(`rang.${ansicht}.text`)}</p>
      <div class="inhalt">
        {#if !geladen}<p class="leise" aria-hidden="true"></p>
        {:else if zeilen.length}
          <RangTabelle {zeilen} ich={daten?.ich ?? ''} />
          {#if ansicht === 'ich' && r?.ich.platz}<p class="leise">{t('rang.platz', r.ich.platz, r.ich.von)}</p>{/if}
        {:else}
          <p class="leise">{t(ansicht === 'freunde' ? 'rang.leer.freunde' : 'rang.leer.netz')}</p>
        {/if}
      </div>
    </section>
    <section class="karte">
      <h2>{t('rang.neulinge.titel')}</h2>
      <p class="klein">{t('rang.neulinge.text', RATING.belegtPartien, RATING.belegtGegner)}</p>
    </section>
    <p class="status leise klein" aria-live="polite">
      {#if holt}{t('rang.stand.laedt')}{:else if offline}{t('rang.stand.offline')}{:else if abruf}{t('rang.stand.relays', abruf.gelesen, abruf.ausgefallen)}{/if}
      <button class="knopf leise klein" disabled={holt} onclick={holen}>{t('rang.aktualisieren')}</button>
    </p>
    <p class="leise klein">{t('rang.grenzen')}</p>
  {/if}
</main>

<style>
  main { max-width: 720px; margin: 0 auto; padding: var(--a2) 0 var(--a6); display: flex; flex-direction: column; gap: var(--a3); }
  header { display: flex; align-items: center; gap: var(--a3); }
  h1 { font-size: 20px; margin: 0; flex: 1; } h2 { font-size: 16px; margin: 0; }
  .lead, .klein { font-size: 14px; margin: 0; }
  section { display: grid; gap: var(--a2); }
  .inhalt { min-height: 168px; }
  p { margin: 0; }
  .status { display: flex; min-height: var(--ziel); align-items: center; justify-content: space-between; gap: var(--a2); min-height: var(--ziel); }
</style>
