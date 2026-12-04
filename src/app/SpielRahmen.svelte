<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Rahmen um jedes Spiel: Zurück, Name, „So geht's“ (Anleitung, beim ersten Öffnen von selbst), Ansicht wird
     nachgeladen. Fehler im Spiel reißen die App nicht mit. Merkt sich, wann ein Spiel zuletzt geöffnet wurde. -->
<script lang="ts">
  import type { SpielEintrag } from '../spiele/katalog';
  import { lesen, schreiben } from '../kern/speicher';
  import Vorfuehrung from '../ui/Vorfuehrung.svelte';
  let schritt = $state(0), anleitungOffen = $state(false);
  let { spiel }: { spiel: SpielEintrag } = $props();
  const ansicht = $derived(spiel.laden());
  let dialog: HTMLDialogElement | undefined = $state();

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
      if (!(await lesen<boolean>(`gesehen/anleitung/${id}`))) { dialog?.showModal(); await schreiben(`gesehen/anleitung/${id}`, true); }
    })();
  });
</script>

<div class="rahmen"><div class="innen">
  <header>
    <a class="knopf leise klein symbol" href="#/" aria-label="Zurück zur Übersicht" title="Zurück"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7" /></svg></a>
    <h1>{spiel.name}</h1>
    {#if vollbildMoeglich}
      <button class="knopf leise klein symbol" onclick={vollbildUmschalten} aria-label={vollbild ? 'Vollbild beenden' : 'Vollbild'} title={vollbild ? 'Vollbild beenden' : 'Vollbild'}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          {#if vollbild}<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />{:else}<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />{/if}
        </svg>
      </button>
    {/if}
    <button class="knopf leise klein symbol" onclick={() => dialog?.showModal()} aria-label="So geht's" title="So geht's"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2 1-1.2 1.8M12 17h.01" /></svg></button>
  </header>
  <svelte:boundary>
    {#await ansicht}
      <p class="leise mitte">Lädt …</p>
    {:then m}
      <m.default />
    {:catch}
      <p class="karte mitte">Das Spiel ließ sich nicht laden. Prüfe die Verbindung und versuche es noch einmal.</p>
    {/await}
    {#snippet failed(_fehler, neu)}
      <div class="karte mitte">
        <p>Hier ist etwas schiefgegangen. Deine bisherigen Ergebnisse sind gespeichert.</p>
        <button class="knopf" onclick={neu}>Neu starten</button>
      </div>
    {/snippet}
  </svelte:boundary>
</div></div>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} class="anleitung" ontoggle={() => (anleitungOffen = !!dialog?.open)} aria-labelledby="anl-titel" onclick={(e) => { if (e.target === dialog) dialog?.close(); }}>
  <h2 id="anl-titel">So geht's: {spiel.name}</h2>
  {#if anleitungOffen}<Vorfuehrung {spiel} bind:schritt />{/if}
  <ol>{#each spiel.anleitung as text, i (i)}<li class:jetzt={i === schritt}>{text}</li>{/each}</ol>
  {#if iphone && !eigenstaendig}
    <p class="leise tipp">Tipp fürs iPhone: Teilen, dann „Zum Home-Bildschirm“. So startet Fasan Spiele ohne Browserleiste.</p>
  {/if}
  <form method="dialog"><button class="knopf">Verstanden</button></form>
</dialog>

<style>
  .rahmen { position: fixed; inset: 0; overflow-y: auto; overscroll-behavior: contain; background: var(--grund);
    padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
  .innen { max-width: 960px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); min-height: 100%; display: flex; flex-direction: column; }
  .symbol { padding: 0; width: var(--ziel); flex: none; }
  .tipp { font-size: 14px; margin: 0 0 var(--a4); }
  header { display: flex; align-items: center; gap: var(--a2); margin-bottom: var(--a3); min-height: var(--ziel); }
  h1 { font-size: 20px; margin: 0; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mitte { text-align: center; margin-top: var(--a6); }
  .anleitung { border: none; border-radius: var(--r3); background: var(--flaeche); color: var(--text); padding: var(--a5); width: min(92vw, 520px); }
  .anleitung::backdrop { background: rgb(0 0 0 / 0.45); }
  .anleitung h2 { margin: 0 0 var(--a3); font-size: 20px; }
  .anleitung ol { margin: 0 0 var(--a4); padding-left: 1.3em; display: grid; gap: var(--a2); line-height: 1.5; }
  .anleitung li { transition: color var(--dauer), opacity var(--dauer); opacity: .72; }
  .anleitung li.jetzt { opacity: 1; font-weight: 600; color: var(--text); }
  .anleitung { max-height: 92dvh; overflow-y: auto; }
  .anleitung form { display: flex; justify-content: flex-end; margin: 0; }
</style>
