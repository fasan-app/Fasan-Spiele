<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Rahmen um jedes Spiel: „‹ Spiele“ (Symbol mit Wort, Split-Regel 1.6), Name, Vollbild, „So geht's“.
     Beim ersten Öffnen zeigt er die Anleitung ganzseitig (Entwurf V1), danach die Vorschaltseite (Entwurf V2): Spiele mit eigenen
     Einstellungen bauen sie selbst aus ui/Vorschalt.svelte, alle anderen bekommen sie hier. Fehler im Spiel reißen die App nicht mit. -->
<script lang="ts">
  import type { SpielEintrag } from '../spiele/katalog';
  import { lesen, schreiben } from '../kern/speicher';
  import Vorfuehrung from '../ui/Vorfuehrung.svelte';
  import Vorschalt from '../ui/Vorschalt.svelte';
  import { rahmenSetzen } from '../ui/vorschalt';
  import { t } from '../texte';
  let schritt = $state(0), anleitungOffen = $state(false);
  let { spiel }: { spiel: SpielEintrag } = $props();
  const ansicht = $derived(spiel.laden());
  let dialog: HTMLDialogElement | undefined = $state();
  let erstesMal = $state(false), gestartet = $state(false);
  const zustand = $state({ vorschalt: false });
  rahmenSetzen({ get spiel() { return spiel; }, anleitungZeigen: () => dialog?.showModal(), zustand });

  // Feste Spielfläche: Die Seite selbst scrollt nie, nur der Rahmen innen. So bleibt die Browserleiste während des Spiels,
  // wie sie ist (mobile Browser blenden sie nur beim Scrollen der Seite ein und aus), und Ziehen am Rand lädt nicht neu.
  $effect(() => {
    document.documentElement.classList.add('im-spiel');
    return () => document.documentElement.classList.remove('im-spiel');
  });
  // Vollbild gibt es auf Android, PC und iPad; auf dem iPhone nicht (dort hilft „Zum Home-Bildschirm“).
  const vollbildMoeglich = typeof document !== 'undefined' && document.fullscreenEnabled === true;
  let vollbild = $state(typeof document !== 'undefined' && !!document.fullscreenElement);
  $effect(() => {
    const f = () => (vollbild = !!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  });
  async function vollbildUmschalten() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch { /* abgelehnt: nichts tun */ }
  }
  const iphone = typeof navigator !== 'undefined' && /iPhone|iPod/.test(navigator.userAgent);
  const eigenstaendig = typeof matchMedia !== 'undefined' && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches);

  $effect(() => {
    const id = spiel.id;
    void (async () => {
      const zuletzt = (await lesen<Record<string, number>>('zuletzt')) ?? {};
      zuletzt[id] = Date.now();
      await schreiben('zuletzt', zuletzt);
      if (!(await lesen<boolean>(`gesehen/anleitung/${id}`))) { erstesMal = true; dialog?.showModal(); await schreiben(`gesehen/anleitung/${id}`, true); }
    })();
  });
</script>

<div class="rahmen"><div class="innen">
  <header>
    <a class="zurueck" href="#/"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7" /></svg>{t('nav.spiele')}</a>
    <h1 class:still={zustand.vorschalt}>{spiel.name}</h1>
    {#if vollbildMoeglich}
      <button class="knopf leise klein symbol" onclick={vollbildUmschalten} aria-label={t(vollbild ? 'app.vollbildAus' : 'app.vollbild')} title={t(vollbild ? 'app.vollbildAus' : 'app.vollbild')}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          {#if vollbild}<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />{:else}<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />{/if}
        </svg>
      </button>
    {/if}
    <button class="knopf leise klein symbol" onclick={() => dialog?.showModal()} aria-label={t('app.soGehts')} title={t('app.soGehts')}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2 1-1.2 1.8M12 17h.01" /></svg></button>
  </header>
  <svelte:boundary>
    {#await ansicht}
      <p class="leise mitte">{t('app.laedt')}</p>
    {:then m}
      {#if spiel.vorschalt === 'eigen' || gestartet}<m.default />{:else}<Vorschalt spielen={() => (gestartet = true)} />{/if}
    {:catch}
      <p class="karte mitte">{t('app.ladeFehler')}</p>
    {/await}
    {#snippet failed(_fehler, neu)}
      <div class="karte mitte">
        <p>{t('app.absturz')}</p>
        <button class="knopf" onclick={neu}>{t('app.neuStarten')}</button>
      </div>
    {/snippet}
  </svelte:boundary>
</div></div>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} class="anleitung" ontoggle={() => { anleitungOffen = !!dialog?.open; if (!anleitungOffen) erstesMal = false; }} aria-labelledby="anl-titel">
  <div class="seite">
    <div class="buehne">{#if anleitungOffen}<Vorfuehrung {spiel} bind:schritt />{/if}</div>
    <h2 id="anl-titel">{spiel.name}</h2>
    <p class="kurz">{spiel.kurz}</p>
    <ol>{#each spiel.anleitung as text, i (i)}<li class:jetzt={i === schritt}><span class="nr" aria-hidden="true">{i + 1}</span><span>{text}</span></li>{/each}</ol>
    {#if iphone && !eigenstaendig}<p class="leise tipp">{t('app.iphoneTipp')}</p>{/if}
    <form method="dialog" class="fuss"><button class="knopf">{t(erstesMal ? 'vorschalt.losGehts' : 'app.verstanden')}</button></form>
  </div>
</dialog>

<style>
  .rahmen { position: fixed; inset: 0; overflow-y: auto; overscroll-behavior: contain; background: var(--grund);
    padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
  .innen { max-width: 960px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); min-height: 100%; display: flex; flex-direction: column; }
  .symbol { padding: 0; width: var(--ziel); flex: none; }
  .zurueck { display: inline-flex; align-items: center; gap: 2px; min-height: var(--ziel); padding-right: var(--a2); color: var(--akzent);
    font-weight: 600; text-decoration: none; flex: none; }
  h1.still { visibility: hidden; }
  .tipp { font-size: 14px; margin: 0 0 var(--a4); }
  header { display: flex; align-items: center; gap: var(--a2); margin-bottom: var(--a3); min-height: var(--ziel); }
  h1 { font-size: 18px; margin: 0; flex: 1; min-width: 0; text-align: center; line-height: 1.2; overflow-wrap: anywhere; }
  .mitte { text-align: center; margin-top: var(--a6); }
  /* V1: ganzseitig, Vorführung oben, Schritte darunter; der Schritt im Takt der Vorführung wird weich überblendet hervorgehoben. */
  .anleitung { border: none; margin: 0; padding: 0; width: 100%; max-width: 100%; height: 100%; max-height: 100%; background: var(--grund); color: var(--text); }
  .anleitung[open] { animation: auf calc(var(--dauer) * 1.2) ease-out; }
  @keyframes auf { from { opacity: 0; transform: translateY(12px); } }
  .anleitung::backdrop { background: var(--grund); }
  .seite { max-width: 560px; margin: 0 auto; min-height: 100%; display: flex; flex-direction: column; gap: var(--a3);
    padding: calc(var(--a4) + env(safe-area-inset-top)) var(--a4) 0; }
  .buehne { border-radius: var(--r3); background: var(--flaeche); min-height: 200px; display: grid; place-items: center; overflow: hidden; }
  .anleitung h2 { margin: var(--a2) 0 0; font-size: 26px; line-height: 1.15; }
  .kurz { margin: 0; color: var(--leise); font-size: 17px; }
  .anleitung ol { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--a2); }
  .anleitung li { display: flex; gap: var(--a3); align-items: flex-start; line-height: 1.45; color: var(--leise); transition: color var(--dauer); }
  .anleitung li.jetzt { color: var(--text); }
  .nr { flex: none; width: 26px; height: 26px; border-radius: 50%; background: var(--flaeche2); color: var(--text); display: grid; place-items: center;
    font-size: 14px; font-weight: 700; margin-top: 1px; transition: background var(--dauer), color var(--dauer); }
  li.jetzt .nr { background: var(--akzent); color: var(--auf-akzent); }
  .anleitung .fuss { position: sticky; bottom: 0; margin: auto 0 0; padding: var(--a3) 0 calc(var(--a3) + env(safe-area-inset-bottom));
    background: linear-gradient(transparent, var(--grund) 18px); display: flex; }
  .anleitung .fuss .knopf { flex: 1; min-height: 56px; font-size: 18px; }
</style>
