<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – „Online“ auf der Vorschaltseite (Brettspiele): ohne Profil zuerst anlegen (mit 12 Wörtern und Sicherungshinweis),
     danach eigene Räume dieses Spiels, Beitreten per Link, und der feste Hauptknopf unten erstellt einen neuen Raum. Es entsteht
     erst beim Tippen auf „Neuen Raum erstellen“ oder „Beitreten“ eine Verbindung, vorher nicht. -->
<script module lang="ts">
  /// Vorab gelesener Stand (nur lokal: Konto und Raumliste, keine Verbindung). So steht beim Tippen auf „Online“ die endgültige Ansicht
  /// sofort da: sonst erschien erst eine leere Fläche und dann das Formular, und „Dein Stand“ darunter sprang zweimal.
  let vorab: { schritt: 'profil' | 'raeume'; raeume: RaumInfo[] } | null = null;
  export async function vorwaermen(spielId: string): Promise<void> {
    try {
      await kontoNeuLesen();
      vorab = netz.konto?.angemeldet ? { schritt: 'raeume', raeume: await raeumeVon(spielId) } : { schritt: 'profil', raeume: [] };
    } catch { vorab = null; }
  }
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '../../texte';
  import { netzText } from '../../netz/texte';
  import type { RaumInfo } from '../../netz/dienst';
  import { netz, kontoNeuLesen, raeumeVon, raumBeitreten, raumErstellen } from './netz.svelte';
  import ProfilForm from './ProfilForm.svelte';
  import { geraetSicht, iosImBrowserTab } from '../../kern/geraet';
  const iosHinweis = iosImBrowserTab(geraetSicht());

  let { spielId, knopfText = $bindable(''), arbeitet = $bindable(false) }: { spielId: string; knopfText?: string; arbeitet?: boolean } = $props();
  // svelte-ignore state_referenced_locally
  let schritt = $state<'laedt' | 'profil' | 'raeume'>(vorab?.schritt ?? 'laedt');
  // svelte-ignore state_referenced_locally
  let raeume = $state<RaumInfo[]>(vorab?.raeume ?? []);
  let form: ProfilForm | undefined = $state(), woerterAn = $state(false);
  let nameFeld = $state(''), link = $state(''), fehler = $state('');

  async function lesen() { raeume = await raeumeVon(spielId); }
  onMount(async () => {
    await kontoNeuLesen();
    if (netz.konto?.angemeldet) { await lesen(); schritt = 'raeume'; } else schritt = 'profil';
  });
  $effect(() => { knopfText = schritt === 'profil' ? (woerterAn ? t('profil.notiert') : t('profil.anlegen')) : arbeitet ? t('online.erstelle') : t('online.erstellen'); });

  const oeffnen = (tag: string) => { location.hash = `#/online/${tag}`; };
  /// Hauptknopf der Vorschaltseite
  export async function weiter(): Promise<void> {
    if (arbeitet) return;
    if (schritt === 'profil') { if (woerterAn) form?.bestaetigen(); else await form?.anlegen(); return; }
    if (schritt !== 'raeume') return;
    arbeitet = true; fehler = '';
    try { oeffnen((await raumErstellen(spielId)).tag); } finally { arbeitet = false; }
  }
  async function beitreten() {
    if (arbeitet || !link.trim()) return;
    arbeitet = true; fehler = '';
    try {
      const r = await raumBeitreten(link);
      if (!r.ok) fehler = netzText(r.grund);
      else if (r.spiel !== spielId) fehler = netzText('falsches-spiel');
      else oeffnen(r.tag);
    } finally { arbeitet = false; }
  }
  const standText = (r: RaumInfo) => !r.stand ? t('online.stand.lobby') : r.stand.vorbei ? t('online.stand.vorbei') : r.stand.amZugIch ? t('online.stand.dran') : t('online.stand.laeuft');
</script>

<div class="online">
  {#if iosHinweis}<p class="ios-hinweis" role="note">{t('speicher.iosHinweis')}</p>{/if}
  {#if schritt === 'profil'}
    <p class="leise">{t('online.profilNoetig')}</p>
    <ProfilForm bind:this={form} bind:nameFeld bind:zeigtWoerter={woerterAn} knopfSichtbar={false} fertig={async () => { await kontoNeuLesen(); await lesen(); schritt = 'raeume'; }} />
  {:else if schritt === 'raeume' && netz.konto?.angemeldet}
    <p class="ich">{t('online.dasProfil', netz.konto.name || t('lobby.ohneName'))} <a href="#/profil">{t('online.profil')}</a></p>
    <section class="raeume" aria-labelledby="ow-raeume">
      <h3 id="ow-raeume">{t('online.meineRaeume')}</h3>
      {#if raeume.length === 0}
        <p class="leise klein">{t('online.keineRaeume')}</p>
      {:else}
        <ul>
          {#each raeume as r (r.tag)}
            <li>
              <span class="was"><strong>{r.mitspieler.length ? t('online.mit', r.mitspieler.join(', ')) : t('online.allein')}</strong><small class="leise">{standText(r)}</small></span>
              <button class="knopf leise klein" onclick={() => oeffnen(r.tag)}>{t('online.oeffnen')}</button>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
    <section class="beitritt" aria-labelledby="ow-link">
      <h3 id="ow-link">{t('online.linkTitel')}</h3>
      <div class="reihe">
        <input type="text" bind:value={link} placeholder={t('online.linkPlatz')} autocomplete="off" autocapitalize="none" spellcheck="false" aria-label={t('online.linkTitel')} />
        <button class="knopf" disabled={arbeitet || !link.trim()} onclick={beitreten}>{t('online.beitreten')}</button>
      </div>
      <p class="fehler" role="status">{fehler}</p>
    </section>
    <p class="leise klein">{t('online.privat')}</p>
  {/if}
</div>

<style>
  .ios-hinweis { margin: 0; font-size: 14px; line-height: 1.4; padding: var(--a2); border-radius: var(--r2); background: var(--flaeche2); border-left: 4px solid var(--akzent); }
  .online { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--a4); min-height: 120px; }
  p { margin: 0; line-height: 1.4; }
  .klein { font-size: 14px; }
  .ich { font-size: 15px; }
  h3 { font-size: 15px; margin: 0 0 var(--a2); color: var(--leise); }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--a2); }
  li { display: flex; align-items: center; gap: var(--a2); background: var(--flaeche2); border-radius: var(--r2); padding: var(--a2) var(--a3); min-height: 56px; }
  .was { flex: 1; min-width: 0; display: grid; overflow-wrap: anywhere; }
  .was small { font-size: 14px; }
  .reihe { display: flex; gap: var(--a2); }
  .reihe .knopf { padding: 0 var(--a4); }
  input { flex: 1; min-width: 0; font: inherit; font-size: 16px; min-height: var(--ziel); padding: 0 var(--a3); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); box-sizing: border-box; }
  .fehler { color: var(--schlecht); font-size: 14px; min-height: 20px; margin-top: var(--a1); }
</style>
