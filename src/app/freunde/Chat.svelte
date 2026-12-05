<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Chat mit einem Freund (#/freunde/chat/<Schlüssel>): nur Text (als Textknoten, nie HTML, Links werden nicht geöffnet),
     Schnell-Antworten aus fester Auswahl, Eingabe fest unten im Fluss (sticky, nicht fixed: Firefox), Menü über dem Inhalt (verschiebt nichts):
     Aktivität zeigen, Freund entfernen, Melden, Blockieren. Ungelesenes zählt nicht, solange der Chat offen ist. -->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import VollbildKnopf from '../../ui/VollbildKnopf.svelte';
  import { t, tn, type Schluessel } from '../../texte';
  import Marke from '../netz/Marke.svelte';
  import { GRENZEN, MELDE_GRUENDE, REAKTIONEN, type ChatNachricht, type MeldeGrund } from '../../freunde/typen';
  import { freunde, dienst } from './freunde.svelte';
  import { uhrText } from './zeit';

  let { pub }: { pub: string } = $props();
  const f = $derived(freunde.ansicht?.freunde.find((x) => x.pub === pub));
  let nachrichten = $state<ChatNachricht[]>([]);
  let text = $state(''), fehler = $state(''), menue = $state(false), sicher = $state(false), melden = $state<'zu' | 'wahl' | 'fertig'>('zu'), grund = $state<MeldeGrund>('beleidigung');
  const anzahl = $derived([...text].length);

  async function lesen() { nachrichten = (await dienst()).chat(pub); await tick(); }
  const unten = () => window.scrollTo(0, document.documentElement.scrollHeight);
  onMount(() => {
    let weg = () => {};
    void (async () => {
      const d = await dienst();
      d.chatOeffnen(pub);
      await lesen(); unten();
      weg = d.beobachten(() => { void lesen().then(() => { const n = document.documentElement; if (n.scrollHeight - window.scrollY - window.innerHeight < 160) unten(); }); });
    })();
    return () => { weg(); void dienst().then((d) => d.chatOeffnen(undefined)); };
  });
  $effect(() => {
    if (!menue) return;
    const zu = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest('.mehr')) menue = false; };
    addEventListener('pointerdown', zu); addEventListener('keydown', zu);
    return () => { removeEventListener('pointerdown', zu); removeEventListener('keydown', zu); };
  });

  async function senden() {
    if (!text.trim()) return;
    fehler = '';
    const r = await (await dienst()).nachricht(pub, text);
    if (!r.ok) { fehler = t(`freunde.fehler.${r.grund}` as Schluessel); return; }
    text = ''; await lesen(); unten();
  }
  async function schnell(code: (typeof REAKTIONEN)[number]) {
    fehler = '';
    const r = await (await dienst()).reaktion(pub, code);
    if (!r.ok) fehler = t(`freunde.fehler.${r.grund}` as Schluessel); else { await lesen(); unten(); }
  }
  async function umschalten() { await (await dienst()).zeigeMich(pub, !f?.zeigeMich); }
  async function entfernen() {
    if (!sicher) { sicher = true; setTimeout(() => (sicher = false), 3000); return; }
    await (await dienst()).entfernen(pub); location.hash = '#/freunde';
  }
  async function speichern() { await (await dienst()).melden(pub, grund); melden = 'fertig'; }
  async function blockieren() { await (await dienst()).blockieren(pub, f?.name ?? ''); location.hash = '#/freunde'; }
  $effect(() => { if (freunde.ansicht && !f && freunde.laeuft && melden !== 'fertig') location.replace('#/freunde'); });
  const label = (n: ChatNachricht) => (n.von === 'ich' ? t('freunde.chat.ich') : f?.name || t('freunde.ohneName'));
</script>

<main>
  <header>
    <a class="knopf leise klein" href="#/freunde">‹ {t('freunde.chat.zurueck')}</a>
    <h1>{#if f}<Marke farbe={f.farbe} />{/if} <span>{f?.name || t('freunde.ohneName')}</span></h1>
    <VollbildKnopf />
    <span class="mehr">
      <button class="knopf leise klein symbol" aria-haspopup="menu" aria-expanded={menue} aria-label={t('freunde.menue')} onclick={() => (menue = !menue)}>⋯</button>
      <div class="menue karte" role="menu" class:offen={menue} inert={!menue}>
        <button role="menuitemcheckbox" aria-checked={!!f?.zeigeMich} class="eintrag" onclick={umschalten}>{t('freunde.zeigeMich')}: {f?.zeigeMich ? t('allg.an') : t('allg.aus')}</button>
        <p class="leise klein">{t('freunde.zeigeMichText')}</p>
        <button role="menuitem" class="eintrag" onclick={() => { melden = 'wahl'; menue = false; }}>{t('freunde.melden')}</button>
        <button role="menuitem" class="eintrag" onclick={blockieren}>{t('freunde.blockieren')}</button>
        <button role="menuitem" class="eintrag" onclick={entfernen}>{sicher ? t('freunde.entfernenSicher') : t('freunde.entfernen')}</button>
      </div>
    </span>
  </header>

  {#if melden !== 'zu'}
    <section class="karte">
      <h2>{t('freunde.melden.titel')}</h2>
      {#if melden === 'wahl'}
        <p class="leise klein">{t('freunde.melden.text')}</p>
        <div class="gruende" role="radiogroup" aria-label={t('freunde.melden.titel')}>
          {#each MELDE_GRUENDE as g (g)}
            <button type="button" role="radio" aria-checked={grund === g} class="chip" class:an={grund === g} onclick={() => (grund = g)}>{t(`freunde.melden.grund.${g}` as Schluessel)}</button>
          {/each}
        </div>
        <div class="reihe"><button class="knopf klein" onclick={speichern}>{t('freunde.melden.speichern')}</button><button class="knopf klein leise" onclick={() => (melden = 'zu')}>{t('allg.abbrechen')}</button></div>
      {:else}
        <p role="status">{t('freunde.melden.fertig')}</p>
        <div class="reihe"><button class="knopf klein" onclick={blockieren}>{t('freunde.melden.auchBlockieren')}</button><button class="knopf klein leise" onclick={() => (melden = 'zu')}>{t('freunde.melden.abbrechen')}</button></div>
      {/if}
    </section>
  {/if}

  <p class="leise klein privat">{t('freunde.chat.privat')}</p>
  <ol class="verlauf" aria-label={t('freunde.chat')}>
    {#each nachrichten as n (n.id)}
      <li class:ich={n.von === 'ich'} class:reaktion={n.art === 'reaktion'}>
        <span class="sr">{label(n)}:</span>
        <span class="blase">{n.art === 'reaktion' ? t(`freunde.reaktion.${n.text}` as Schluessel) : n.text}</span>
        <span class="zeit leise">{uhrText(n.t)}</span>
      </li>
    {/each}
  </ol>
  {#if nachrichten.length === 0}<p class="leise leer">{t('freunde.chat.leer')}</p>{/if}

  <div class="fuss">
    {#if freunde.ansicht?.ausstehend}<p class="leise klein" role="status">{tn('freunde.ausstehend', freunde.ansicht.ausstehend)}</p>{/if}
    <div class="schnell" role="group" aria-label={t('freunde.schnell')}>
      {#each REAKTIONEN as c (c)}<button class="chip" onclick={() => schnell(c)}>{t(`freunde.reaktion.${c}` as Schluessel)}</button>{/each}
    </div>
    <div class="eingabe">
      <textarea rows="2" bind:value={text} maxlength={GRENZEN.textMax} aria-label={t('freunde.chat.eingabe')} placeholder={t('freunde.chat.eingabe')}></textarea>
      <button class="knopf" disabled={!text.trim()} onclick={senden}>{t('freunde.chat.senden')}</button>
    </div>
    <p class="leise klein zeile2" role="status">{fehler || (anzahl > GRENZEN.textMax - 100 ? t('freunde.chat.zeichen', anzahl, GRENZEN.textMax) : ' ')}</p>
  </div>
</main>

<style>
  main { max-width: 720px; margin: 0 auto; padding: var(--a2) var(--a4) 0; min-height: 100dvh; display: flex; flex-direction: column; gap: var(--a2); box-sizing: border-box; }
  header { display: flex; align-items: center; gap: var(--a2); position: sticky; top: 0; z-index: 20; background: var(--grund); padding: var(--a1) 0; }
  h1 { font-size: 18px; margin: 0; flex: 1; display: flex; align-items: center; gap: var(--a2); min-width: 0; }
  h1 span { overflow-wrap: anywhere; }
  h2 { font-size: 17px; margin: 0; }
  p { margin: 0; line-height: 1.4; }
  .klein { font-size: 14px; }
  .mehr { position: relative; }
  .menue { position: absolute; right: 0; top: calc(100% + 4px); width: 270px; max-width: calc(100vw - 24px); display: grid; gap: var(--a1); padding: var(--a2); box-shadow: 0 12px 30px rgb(0 0 0 / .18);
    opacity: 0; visibility: hidden; transition: opacity 120ms ease-out, visibility 0s linear 120ms; z-index: 30; }
  .menue.offen { opacity: 1; visibility: visible; transition: opacity 120ms ease-out; }
  .eintrag { text-align: left; min-height: var(--ziel); padding: 0 var(--a3); border: 0; border-radius: var(--r1); background: none; color: var(--text); font: inherit; font-weight: 600; cursor: pointer; }
  .eintrag:active { background: var(--flaeche2); }
  .menue p { padding: 0 var(--a3) var(--a2); }
  section.karte { display: grid; gap: var(--a2); }
  .gruende, .schnell { display: flex; gap: var(--a2); flex-wrap: wrap; }
  .schnell { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  .schnell::-webkit-scrollbar { display: none; }
  .chip { flex: none; min-height: 40px; padding: 0 var(--a3); border-radius: 999px; border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); font: inherit; font-size: 15px; cursor: pointer; }
  .chip.an { border-color: var(--akzent); box-shadow: 0 0 0 1px var(--akzent); font-weight: 700; }
  .reihe { display: flex; gap: var(--a2); flex-wrap: wrap; }
  .privat { text-align: center; }
  .verlauf { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--a2); flex: 1; justify-content: flex-end; }
  .verlauf li { display: flex; align-items: flex-end; gap: var(--a2); max-width: 88%; align-self: flex-start; }
  .verlauf li.ich { align-self: flex-end; flex-direction: row-reverse; }
  .blase { padding: var(--a2) var(--a3); border-radius: var(--r2); background: var(--flaeche); box-shadow: inset 0 0 0 1.5px var(--linie); white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.35; font-size: 16px; }
  .ich .blase { background: var(--flaeche2); border-bottom-right-radius: var(--r1); }
  li:not(.ich) .blase { border-bottom-left-radius: var(--r1); }
  .reaktion .blase { font-style: italic; }
  .zeit { font-size: 14px; flex: none; }
  .leer { text-align: center; padding: var(--a4) 0; flex: 1; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .fuss { position: sticky; bottom: 0; background: var(--grund); padding: var(--a2) 0 calc(var(--a2) + env(safe-area-inset-bottom)); display: grid; gap: var(--a2); }
  .eingabe { display: grid; grid-template-columns: 1fr auto; gap: var(--a2); align-items: stretch; }
  textarea { font: inherit; font-size: 16px; padding: var(--a2) var(--a3); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); resize: none; box-sizing: border-box; min-width: 0; }
  .zeile2 { min-height: 20px; }
</style>
