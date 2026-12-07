<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Online-Spielfläche, für jedes Spiel gleich (Muster von Mühle und Dame): Raum fehlt / lädt / Lobby (mit Link, Bereit,
     Start, Noch eine Runde) / Partie mit Verbindungszeile, zwei Statuszeilen fester Höhe, der Fläche des Spiels (Snippet) und der Leiste
     unten (Raum, Verlassen mit zweitem Tipp oder Noch eine Runde, Wort „Online“). Nichts springt: Texte wechseln, Plätze bleiben. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { t } from '../../texte';
  import type { Lage } from '../../netz/sicht';
  import Lobby from './Lobby.svelte';
  import Verbindung from './Verbindung.svelte';

  let { lage, link, fehlt, spielId, zeile1, zeile2, punkt, flaeche, aktion, bereit, starten, verlassen, erneut, lobbyText }: {
    lage: Lage<unknown, unknown> | null; link: string; fehlt: boolean; spielId: string;
    zeile1: string; zeile2: string;
    /** Zeichen vor der ersten Statuszeile (wer dran ist) */
    punkt?: Snippet;
    flaeche: Snippet;
    /** eigener Knopf des Spiels an erster Stelle der Leiste (z. B. Würfeln); er ersetzt dort das Wort „Online“ */
    aktion?: Snippet;
    bereit: (b: boolean) => void; starten: () => void; verlassen: () => void; erneut: () => void;
    /** Text des Lobby-Knopfs in der Leiste (Standard: „Raum“) */
    lobbyText?: string;
  } = $props();

  let lobbyZeigen = $state(false), sicher = $state(false);
  let uhr: ReturnType<typeof setTimeout> | undefined;
  $effect(() => { if (lage?.phase === 'laeuft') lobbyZeigen = false; });
  $effect(() => () => clearTimeout(uhr));
  /** Verlassen braucht einen zweiten Tipp (kein versehentliches Gehen); der Knopf behält Platz und Breite. */
  function gehen() {
    if (!sicher) { sicher = true; clearTimeout(uhr); uhr = setTimeout(() => (sicher = false), 3000); return; }
    clearTimeout(uhr); sicher = false; verlassen();
  }
  const ende = $derived(lage?.phase === 'vorbei');
</script>

{#if fehlt}
  <div class="karte mitte"><p>{t('online.fehlt')}</p><a class="knopf" href={`#/spiel/${spielId}`}>{t('online.zuRaeumen')}</a></div>
{:else if !lage}
  <p class="leise mitte">{t('online.laedt')}</p>
{:else if lage.phase === 'laedt' || lage.phase === 'lobby' || lobbyZeigen}
  <Lobby {lage} {link} nochmal={lage.phase === 'vorbei'} zumSpiel={lage.phase === 'laeuft' || lage.phase === 'vorbei' ? () => (lobbyZeigen = false) : undefined}
    {bereit} {starten} {verlassen} {erneut} />
{:else}
  <div class="spiel">
    <Verbindung netz={lage.netz} abgeglichen={lage.stand.abgeglichen} {erneut} />
    <div class="status" aria-live="polite">
      <p class="z1">{@render punkt?.()}<span>{zeile1}</span></p>
      <p class="z2 leise" class:leer={!zeile2}>{zeile2}</p>
    </div>
    <div class="flaeche">{@render flaeche()}</div>
    <div class="leiste" class:mitAktion={!!aktion}>
      {#if aktion && !ende}{@render aktion()}{/if}
      <button class="knopf leise" onclick={() => (lobbyZeigen = true)}>{lobbyText ?? t('lobby.titel')}</button>
      {#if ende}
        <button class="knopf" disabled={!lage.kannStarten} onclick={starten}>{t('lobby.nochmal')}</button>
      {:else}
        <button class="knopf leise" onclick={gehen}>{sicher ? t('lobby.verlassenSicher') : t('lobby.verlassen')}</button>
      {/if}
      {#if !aktion || ende}<span class="stufe leise">{t('vorschalt.online')}</span>{/if}
    </div>
  </div>
{/if}

<style>
  .mitte { text-align: center; margin-top: var(--a6); display: grid; gap: var(--a3); justify-items: center; }
  .spiel { display: flex; flex-direction: column; align-items: stretch; gap: var(--a2); flex: 1; min-height: 0; }
  /* Zwei Zeilen fester Höhe: wechselnde Texte verschieben nie die Fläche. */
  .status { display: grid; gap: 2px; }
  .status p { margin: 0; text-align: center; text-wrap: balance; hyphens: manual; overflow-wrap: normal; }
  .z1 { height: 24px; font-size: 17px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: var(--a2); }
  .z1 span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .z2.leer { height: 0; }
  .z2 { height: 40px; font-size: 14px; line-height: 20px; overflow: hidden; }
  /* Die Fläche des Spiels füllt diesen Platz (absolut, im Seitenverhältnis); auf sehr kleinen Bildschirmen mindestens 300 px hoch. */
  .flaeche { flex: 1; min-height: 300px; position: relative; }
  .leiste { display: grid; grid-template-columns: 1fr 1fr auto; gap: var(--a2); align-items: center; }
  .leiste.mitAktion { grid-template-columns: auto minmax(0, 1fr) auto; }
  .leiste :global(.knopf) { padding: 0 var(--a2); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stufe { font-size: 14px; padding: 0 var(--a2); white-space: nowrap; }
</style>
