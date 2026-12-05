<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Freunde (#/freunde), Inhalt im Hauptrahmen: Einladungen, Anfragen, Freundesliste, Freund hinzufügen (eigener Link,
     fremden Code einfügen), offene eigene Anfragen, Blockliste. Leerer Zustand erklärt das Prinzip. Alles Zeichnen wartet, bis der Dienst
     geladen ist (App.svelte), damit nichts nachrutscht. Texte nur als Text gesetzt, nie als HTML. -->
<script lang="ts">
  import { t, tn } from '../../texte';
  import { finde } from '../../spiele/katalog';
  import { netzText } from '../../netz/texte';
  import { raumBeitreten } from '../netz/netz.svelte';
  import Marke from '../netz/Marke.svelte';
  import { kennung } from '../../freunde/code';
  import type { Schluessel } from '../../texte';
  import { freunde, dienst } from './freunde.svelte';
  import { zeitText } from './zeit';

  import { onMount } from 'svelte';
  const a = $derived(freunde.ansicht);
  let meinLink = $state('');
  onMount(async () => { meinLink = (await dienst()).meinLink(); });
  let code = $state(''), meldung = $state<{ art: 'ok' | 'fehler'; text: string }>({ art: 'ok', text: '' });
  let arbeitet = $state(false), kopiert = $state(false);
  const teilen = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const fehlerText = (g: string) => t(`freunde.fehler.${g}` as Schluessel);
  const leer = $derived(!!a && a.freunde.length === 0 && a.eingehend.length === 0 && a.einladungen.length === 0 && a.ausgehend.length === 0);

  async function senden() {
    if (arbeitet || !code.trim()) return;
    arbeitet = true; meldung = { art: 'ok', text: '' };
    try {
      const r = await (await dienst()).anfrageAnCode(code);
      if (r.ok) {
        const f = freunde.ansicht?.freunde.some((x) => x.pub === r.pub);
        meldung = { art: 'ok', text: t(f ? 'freunde.hinzu.nochmal' : 'freunde.hinzu.gesendet') };
        code = '';
      } else meldung = { art: 'fehler', text: fehlerText(r.grund) };
    } finally { arbeitet = false; }
  }
  async function kopieren() {
    try { await navigator.clipboard.writeText((await dienst()).meinLink()); kopiert = true; setTimeout(() => (kopiert = false), 2500); }
    catch { meldung = { art: 'fehler', text: t('freunde.hinzu.kopierFehler') }; }
  }
  async function weitergeben() { try { await navigator.share({ url: (await dienst()).meinLink() }); } catch { /* abgebrochen */ } }
  async function tun(f: (d: Awaited<ReturnType<typeof dienst>>) => Promise<{ ok: boolean }>) { await f(await dienst()); }
  async function beitreten(e: { id: string; raum: string }) {
    meldung = { art: 'ok', text: '' };
    const r = await raumBeitreten(e.raum);
    if (!r.ok) { meldung = { art: 'fehler', text: netzText(r.grund) }; return; }
    (await dienst()).einladungVerwerfen(e.id);
    location.hash = `#/online/${r.tag}`;
  }
  const name = (n: string) => n || t('freunde.ohneName');
  const spielName = (id: string) => finde(id)?.name ?? id;
</script>

{#if !a || !a.ich}
  <section class="karte block">
    <h2>{t('freunde.keinProfil.titel')}</h2>
    <p>{t('freunde.keinProfil.text')}</p>
    <a class="knopf" href="#/profil">{t('freunde.profilAnlegen')}</a>
  </section>
{:else}
  <div class="seite">
    {#if a.einladungen.length}
      <section aria-labelledby="fr-einl">
        <h2 id="fr-einl">{t('freunde.einladungen.titel')}</h2>
        <ul>
          {#each a.einladungen as e (e.id)}
            <li>
              <div class="kopf"><b>{t('freunde.einladung.text', name(e.vonName), spielName(e.spiel))}</b><span class="leise klein">{t('freunde.einladung.bis', zeitText(e.t + e.gueltig))}</span></div>
              <div class="knoepfe">
                <button class="knopf klein" onclick={() => beitreten(e)}>{t('freunde.beitreten')}</button>
                <button class="knopf klein leise" onclick={async () => (await dienst()).einladungVerwerfen(e.id)}>{t('freunde.verwerfen')}</button>
              </div>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if a.eingehend.length}
      <section aria-labelledby="fr-anf">
        <h2 id="fr-anf">{t('freunde.anfragen.titel')}</h2>
        <ul>
          {#each a.eingehend as f (f.pub)}
            <li>
              <div class="kopf"><Marke farbe={f.farbe} /><b>{name(f.name)}</b><span class="leise klein kenn">{t('freunde.kennung', kennung(f.pub))}</span></div>
              <div class="knoepfe">
                <button class="knopf klein" onclick={() => tun(async (d) => d.annehmen(f.pub))}>{t('freunde.annehmen')}</button>
                <button class="knopf klein leise" onclick={() => tun(async (d) => d.ablehnen(f.pub))}>{t('freunde.ablehnen')}</button>
                <button class="knopf klein leise" onclick={() => tun(async (d) => d.blockieren(f.pub, f.name))}>{t('freunde.blockieren')}</button>
              </div>
            </li>
          {/each}
        </ul>
        <p class="leise klein">{t('freunde.anfragen.hinweis')}</p>
      </section>
    {/if}

    {#if a.freunde.length}
      <section aria-labelledby="fr-liste">
        <h2 id="fr-liste">{t('freunde.liste.titel')}</h2>
        <ul>
          {#each a.freunde as f (f.pub)}
            <li class="freund">
              <a class="kopf wer" href="#/freunde/chat/{f.pub}" aria-label={f.ungelesen ? t('freunde.chat.neu', f.ungelesen) : t('freunde.chat')}>
                <Marke farbe={f.farbe} />
                <span class="text"><b>{name(f.name)}</b><span class="leise klein">{f.zuletzt ? t('freunde.zuletzt', zeitText(f.zuletzt)) : t('freunde.zuletztNie')}</span></span>
              </a>
              <div class="knoepfe">
                <a class="knopf klein leise" href="#/freunde/spielen/{f.pub}">{t('freunde.spielen')}</a>
                <a class="knopf klein" href="#/freunde/chat/{f.pub}">{t('freunde.chat')}{#if f.ungelesen}<span class="neu" aria-hidden="true">{f.ungelesen > 9 ? '9+' : f.ungelesen}</span>{/if}</a>
              </div>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if leer}
      <section class="karte block">
        <h2>{t('freunde.leer.titel')}</h2>
        <p>{t('freunde.leer.text')}</p>
        <h3>{t('freunde.leer.warumTitel')}</h3>
        <p class="leise">{t('freunde.leer.warum')}</p>
      </section>
    {/if}

    <section class="karte block" aria-labelledby="fr-hinzu">
      <h2 id="fr-hinzu">{t('freunde.hinzu.titel')}</h2>
      <p class="leise klein">{t('freunde.hinzu.meinText')}</p>
      <input class="link" type="text" readonly value={meinLink} aria-label={t('freunde.hinzu.meinFeld')} onfocus={(e) => e.currentTarget.select()} data-geheim />
      <div class="knoepfe">
        <button class="knopf klein" onclick={kopieren}>{kopiert ? t('freunde.hinzu.kopiert') : t('freunde.hinzu.kopieren')}</button>
        {#if teilen}<button class="knopf klein leise" onclick={weitergeben}>{t('freunde.hinzu.teilen')}</button>{/if}
      </div>
      <label class="feld"><span class="leise klein">{t('freunde.hinzu.feld')}</span>
        <input type="text" bind:value={code} autocomplete="off" autocapitalize="none" spellcheck="false" onkeydown={(e) => { if (e.key === 'Enter') senden(); }} /></label>
      <div class="knoepfe"><button class="knopf klein" disabled={arbeitet || !code.trim()} onclick={senden}>{t('freunde.hinzu.senden')}</button></div>
      <p class="status klein" class:fehler={meldung.art === 'fehler'} role="status">{meldung.text || ' '}</p>
    </section>

    {#if a.ausgehend.length}
      <section aria-labelledby="fr-warte">
        <h2 id="fr-warte">{t('freunde.wartet.titel')}</h2>
        <ul>
          {#each a.ausgehend as f (f.pub)}
            <li>
              <div class="kopf"><Marke farbe={f.farbe} /><b>{f.name ? name(f.name) : t('freunde.kennung', kennung(f.pub))}</b></div>
              <div class="knoepfe"><button class="knopf klein leise" onclick={() => tun(async (d) => d.zurueckziehen(f.pub))}>{t('freunde.zurueckziehen')}</button></div>
            </li>
          {/each}
        </ul>
        <p class="leise klein">{t('freunde.wartet.text')}</p>
      </section>
    {/if}

    {#if a.ausstehend}<p class="leise klein" role="status">{tn('freunde.ausstehend', a.ausstehend)}</p>{/if}
    <a class="block-link" href="#/freunde/block">{t('freunde.block.link', a.blockierte.length)}</a>
  </div>
{/if}

<style>
  .seite { display: grid; gap: var(--a4); padding-top: var(--a2); max-width: 720px; }
  section { display: grid; gap: var(--a2); }
  h2 { font-size: 17px; line-height: 24px; margin: 0; }
  h3 { font-size: 15px; margin: var(--a2) 0 0; }
  p { margin: 0; line-height: 1.45; }
  .klein { font-size: 14px; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; }
  li { display: grid; gap: var(--a2); padding: var(--a2) 0; border-top: 1px solid var(--linie); }
  li:first-child { border-top: 0; }
  .kopf { display: flex; align-items: center; gap: var(--a2); flex-wrap: wrap; min-width: 0; }
  .kopf b { overflow-wrap: anywhere; }
  .kenn { font-variant-numeric: tabular-nums; }
  .freund { grid-template-columns: 1fr auto; align-items: center; }
  .wer { text-decoration: none; color: var(--text); min-height: var(--ziel); flex-wrap: nowrap; }
  .text { display: grid; min-width: 0; }
  .knoepfe { display: flex; gap: var(--a2); flex-wrap: wrap; }
  .knoepfe .knopf { min-width: 40px; text-decoration: none; }
  .neu { margin-left: var(--a2); min-width: 22px; height: 22px; padding: 0 5px; border-radius: 11px; background: var(--auf-akzent); color: var(--akzent); font-size: 14px; line-height: 22px; text-align: center; font-weight: 700; }
  .block { gap: var(--a2); }
  .feld { display: grid; gap: var(--a1); }
  input { font: inherit; font-size: 16px; min-height: var(--ziel); padding: 0 var(--a3); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); width: 100%; box-sizing: border-box; }
  .link { font-size: 14px; background: var(--flaeche2); text-overflow: ellipsis; }
  .status { min-height: 20px; }
  .fehler { color: var(--schlecht); }
  .block-link { justify-self: start; min-height: var(--ziel); display: inline-flex; align-items: center; color: var(--leise); font-size: 14px; }
</style>
