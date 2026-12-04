<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Rahmen um jedes Spiel: Zurück, Name, „So geht's“ (Anleitung, beim ersten Öffnen von selbst), Ansicht wird
     nachgeladen. Fehler im Spiel reißen die App nicht mit. Merkt sich, wann ein Spiel zuletzt geöffnet wurde. -->
<script lang="ts">
  import type { SpielEintrag } from '../spiele/katalog';
  import { lesen, schreiben } from '../kern/speicher';
  let { spiel }: { spiel: SpielEintrag } = $props();
  const ansicht = $derived(spiel.laden());
  let dialog: HTMLDialogElement | undefined = $state();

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

<div class="rahmen">
  <header>
    <a class="knopf leise klein" href="#/" aria-label="Zurück zur Übersicht">‹ Zurück</a>
    <h1>{spiel.name}</h1>
    <button class="knopf leise klein" onclick={() => dialog?.showModal()}>So geht's</button>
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
</div>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} class="anleitung" aria-labelledby="anl-titel" onclick={(e) => { if (e.target === dialog) dialog?.close(); }}>
  <h2 id="anl-titel">So geht's: {spiel.name}</h2>
  <ol>{#each spiel.anleitung as schritt, i (i)}<li>{schritt}</li>{/each}</ol>
  <form method="dialog"><button class="knopf">Verstanden</button></form>
</dialog>

<style>
  .rahmen { max-width: 960px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); min-height: 100dvh; display: flex; flex-direction: column; }
  header { display: flex; align-items: center; gap: var(--a3); margin-bottom: var(--a3); }
  h1 { font-size: 20px; margin: 0; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mitte { text-align: center; margin-top: var(--a6); }
  .anleitung { border: none; border-radius: var(--r3); background: var(--flaeche); color: var(--text); padding: var(--a5); width: min(92vw, 520px); }
  .anleitung::backdrop { background: rgb(0 0 0 / 0.45); }
  .anleitung h2 { margin: 0 0 var(--a3); font-size: 20px; }
  .anleitung ol { margin: 0 0 var(--a4); padding-left: 1.3em; display: grid; gap: var(--a2); line-height: 1.5; }
  .anleitung form { display: flex; justify-content: flex-end; margin: 0; }
</style>
