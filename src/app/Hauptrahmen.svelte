<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Rahmen der Hauptbereiche nach Entwurf S1 (freigegeben 04.12. 16:39):
     oben angeheftet Fasan-Zeichen, Titel, Suche, Avatar (Profil, Statistik, Einstellungen);
     unten drei Reiter mit Symbol und Wort (Apple HIG: Tab-Leiste auf dem iPhone unten). Ab 840 px wandern die Reiter in die obere Leiste.
     Kopf bekommt einen Schatten, sobald Inhalt darunter liegt; unten blendet der Inhalt weich aus, solange noch etwas folgt
     (NN/g „Illusion of Completeness“). Keine Unschärfe: backdrop-filter ruckelt auf alten Android-Geräten (Recherche 04.12.). -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Logo from '../ui/Logo.svelte';
  import VollbildKnopf from '../ui/VollbildKnopf.svelte';
  import { t } from '../texte';
  import { plakette } from './freunde/plakette.svelte';

  type Bereich = 'spiele' | 'freunde' | 'ranglisten';
  let { bereich, titel, children }: { bereich: Bereich; titel: string; children: Snippet } = $props();

  const REITER: [Bereich, string][] = [['spiele', '#/'], ['freunde', '#/freunde'], ['ranglisten', '#/ranglisten']];
  let menue = $state(false);
  // Menü schließt bei Tipp daneben und mit Escape
  $effect(() => {
    if (!menue) return;
    const zu = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as Element).closest('.konto')) menue = false; };
    addEventListener('pointerdown', zu); addEventListener('keydown', zu);
    return () => { removeEventListener('pointerdown', zu); removeEventListener('keydown', zu); };
  });
</script>

{#snippet symbol(b: Bereich)}
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    {#if b === 'spiele'}<rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><circle cx="17" cy="17" r="3.6" />
    {:else if b === 'freunde'}<circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19.5c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><circle cx="16.5" cy="9.5" r="2.6" /><path d="M15.8 14.6c2.3.1 4 1.6 4.7 4.4" />
    {:else}<path d="M8 20.5V11h8v9.5M3.5 20.5V15H8M16 17h4.5v3.5M2.5 20.5h19" /><path d="M12 3.2l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" />{/if}
  </svg>
{/snippet}

{#snippet reiter(klasse: string)}
  <nav class={klasse} aria-label={t('nav.haupt')}>
    {#each REITER as [b, ziel] (b)}
      <a href={ziel} class:an={bereich === b} aria-current={bereich === b ? 'page' : undefined}>{@render symbol(b)}<span>{t(`nav.${b}`)}</span>{#if b === 'freunde' && plakette.n > 0}<span class="plak" role="status"><span aria-hidden="true">{plakette.n > 9 ? '9+' : plakette.n}</span><span class="sr">{t('freunde.plakette', plakette.n)}</span></span>{/if}</a>
    {/each}
  </nav>
{/snippet}

<div class="haupt">
<header class="kopf">
  <div class="innen">
    <a class="marke" href="#/" aria-label={t('nav.spiele')}><Logo hoehe={20} /></a>
    <h1>{titel}</h1>
    {@render reiter('reiter-oben')}
    <span class="frei"></span>
    <a class="rund" href="#/suche" aria-label={t('nav.suchen')}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5" /></svg>
    </a>
    <VollbildKnopf klasse="rund" />
    <span class="konto">
      <button class="rund" aria-haspopup="menu" aria-expanded={menue} aria-label={t('nav.konto')} onclick={() => (menue = !menue)}>
        <span class="avatar" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="12" cy="9" r="4" /><path d="M4.5 20c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6z" /></svg>
        </span>
      </button>
      <div class="menue karte" role="menu" class:offen={menue} inert={!menue}>
        <a class="eintrag" role="menuitem" href="#/profil">{t('konto.profil')}</a>
        <a class="eintrag" role="menuitem" href="#/freunde">{t('konto.freunde')}</a>
        <a class="eintrag" role="menuitem" href="#/statistik">{t('start.statistik')}</a>
        <a class="eintrag" role="menuitem" href="#/einstellungen">{t('einst.titel')}</a>
      </div>
    </span>
  </div>
</header>

<main class="inhalt">{@render children()}</main>

{@render reiter('reiter-unten')}
</div>

<style>
  .kopf { position: sticky; top: 0; z-index: 30; padding-top: env(safe-area-inset-top);
    background: var(--grund); /* deckend: keine Schrift auf durchscheinender Fläche (Prüfliste C2) */ }
  /* Schatten erscheint, sobald Inhalt unter den Kopf rutscht: an den Scrollstand gebunden (Compositor, kein Skript, kein Zwischenzustand).
     Ohne Unterstützung (ältere Browser) bleibt der Kopf schattenlos. */
  @supports (animation-timeline: scroll()) {
    .kopf { animation: schatten linear both; animation-timeline: scroll(root); animation-range: 0 24px; }
  }
  @keyframes schatten { from { box-shadow: 0 1px 0 transparent; } to { box-shadow: 0 1px 0 var(--linie), 0 6px 16px rgb(0 0 0 / .08); } }
  .innen { max-width: 1080px; margin: 0 auto; display: flex; align-items: center; gap: var(--a1); min-height: 52px; padding: 0 var(--a1) 0 var(--a3); }
  .marke { color: var(--akzent); display: inline-flex; align-items: center; justify-content: center; min-width: 40px; min-height: var(--ziel); }
  h1 { font-size: 20px; line-height: 1.15; margin: 0; letter-spacing: -0.01em; min-width: 0; overflow-wrap: anywhere; }
  .frei { flex: 1; }
  .rund, .kopf :global(button.rund) { width: var(--ziel); height: var(--ziel); display: inline-flex; align-items: center; justify-content: center; border-radius: 999px;
    background: none; border: 0; color: var(--text); cursor: pointer; padding: 0; flex: none; }
  .rund:active, .kopf :global(button.rund:active) { background: var(--flaeche2); }
  .avatar { width: 30px; height: 30px; border-radius: 50%; background: var(--flaeche2); color: var(--leise); display: grid; place-items: center;
    box-shadow: inset 0 0 0 1.5px var(--linie); }
  .konto { position: relative; }
  /* Menü liegt über dem Inhalt: Öffnen verschiebt nichts. */
  .menue { --kurz: calc(var(--dauer) * .7); position: absolute; right: 0; top: calc(100% + 4px); min-width: 250px; max-width: calc(100vw - 24px); display: grid; padding: var(--a1);
    box-shadow: 0 12px 30px rgb(0 0 0 / .18); opacity: 0; visibility: hidden; transform: translateY(-4px) scale(.98); transform-origin: top right;
    transition: opacity var(--kurz) ease-out, transform var(--kurz) ease-out, visibility 0s linear var(--kurz); }
  .menue.offen { opacity: 1; visibility: visible; transform: none; transition: opacity var(--kurz) ease-out, transform var(--kurz) ease-out, visibility 0s; }
  .eintrag { display: grid; align-content: center; min-height: var(--ziel); padding: var(--a2) var(--a3); border-radius: var(--r1); color: var(--text);
    text-decoration: none; font-weight: 600; }
  a.eintrag:active, a.eintrag:hover { background: var(--flaeche2); }
  .eintrag.aus { color: var(--leise); font-weight: 600; }

  .haupt { min-height: 100dvh; display: flex; flex-direction: column; }
  .inhalt { flex: 1; width: 100%; max-width: 1080px; margin: 0 auto; padding: var(--a1) var(--a4) var(--a4); }

  /* sticky statt fixed: Firefox für Android verschiebt fixed+bottom während die Adressleiste ein- und ausfährt und lässt es dann springen
     (Mozilla-Fehler 1880375 und verwandte); sticky liegt im Fluss und bleibt in allen Browsern unten. */
  .reiter-unten { position: sticky; bottom: 0; z-index: 30; display: grid; grid-template-columns: repeat(3, 1fr);
    padding-bottom: env(safe-area-inset-bottom); background: var(--flaeche); box-shadow: 0 -1px 0 var(--linie); }
  .reiter-unten a { display: grid; justify-items: center; align-content: center; gap: 2px; min-height: 54px; padding: 6px var(--a1) 4px;
    color: var(--leise); text-decoration: none; font-size: 14px; font-weight: 600; text-align: center; line-height: 1.15; }
  .reiter-unten a.an { color: var(--akzent); }
  .reiter-unten a:active { background: var(--flaeche2); }
  .reiter-oben { display: none; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  /* Plakette liegt über dem Symbol: erscheint sie, verschiebt sich nichts */
  .plak { position: absolute; top: 4px; left: calc(50% + 6px); min-width: 20px; height: 20px; padding: 0 5px; box-sizing: border-box; border-radius: 10px; background: var(--akzent); color: var(--auf-akzent); font-size: 14px; line-height: 20px; text-align: center; font-weight: 700; }
  .reiter-unten a { position: relative; }
  /* Unten blendet der Inhalt aus, solange noch etwas folgt: Verlauf direkt über der Reiterleiste (fährt mit ihr), in den letzten
     48 px vor dem Ende verschwindet er. Ohne scroll-gebundene Animation (Firefox) bleibt er aus. */
  .reiter-unten::before { content: ''; position: absolute; left: 0; right: 0; bottom: 100%; height: 32px; pointer-events: none;
    background: linear-gradient(transparent, var(--grund)); opacity: 0; }
  @supports (animation-timeline: scroll()) {
    .reiter-unten::before { animation: blende linear both; animation-timeline: scroll(root); animation-range: calc(100% - 48px) 100%; }
  }
  @keyframes blende { from { opacity: 1; } to { opacity: 0; } }

  @media (min-width: 840px) {
    .reiter-unten { display: none; }
    .inhalt { padding-bottom: var(--a7); }
    h1 { display: none; }
    .reiter-oben { display: flex; gap: var(--a1); margin-left: var(--a3); }
    .reiter-oben a { display: inline-flex; align-items: center; gap: var(--a2); min-height: 40px; padding: 0 var(--a3); border-radius: 999px;
      color: var(--leise); text-decoration: none; font-weight: 600; }
    .reiter-oben a.an { color: var(--text); background: var(--flaeche2); }
    .reiter-oben a:hover { color: var(--text); }
    .reiter-oben a { position: relative; }
    .reiter-oben .plak { position: static; }
  }
  :root[data-stil='bauhaus'] .avatar { border-radius: 0; }
</style>
