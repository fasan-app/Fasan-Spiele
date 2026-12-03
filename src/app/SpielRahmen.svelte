<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Rahmen um jedes Spiel: Zurück, Name, Ansicht wird nachgeladen. Fehler im Spiel reißen die App nicht mit. -->
<script lang="ts">
  import type { SpielEintrag } from '../spiele/katalog';
  let { spiel }: { spiel: SpielEintrag } = $props();
  const ansicht = $derived(spiel.laden());
</script>

<div class="rahmen">
  <header>
    <a class="knopf leise klein" href="#/" aria-label="Zurück zur Übersicht">‹ Zurück</a>
    <h1>{spiel.name}</h1>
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

<style>
  .rahmen { max-width: 960px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); min-height: 100dvh; display: flex; flex-direction: column; }
  header { display: flex; align-items: center; gap: var(--a3); margin-bottom: var(--a3); }
  h1 { font-size: 20px; margin: 0; }
  .mitte { text-align: center; margin-top: var(--a6); }
</style>
