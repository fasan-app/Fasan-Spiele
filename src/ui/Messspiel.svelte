<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Ablauf für Trainingsspiele: Vortest → Training → Nachtest → Bilanz. Eine Messung = mehrere Versuche, Wert = Median.
     Ehrlich: Verbesserung gilt für genau diese Aufgabe und dieses Gerät. -->
<script lang="ts">
  import { konfetti } from './effekte';
  import type { Snippet } from 'svelte';
  import { bilanz, ergebnisse, geraetKennung, median, speichern, type Art, type Ergebnis, type Massstab } from '../kern/messung';
  import { melde, tonBereit } from './rueckmeldung';

  let { spiel, massstab, versuche = 5, anleitung, aufgabe }: {
    spiel: string; massstab: Massstab; versuche?: number; anleitung: string;
    aufgabe: Snippet<[(wert: number | null | undefined) => void, number]>;
  } = $props();

  let liste: Ergebnis[] = $state([]);
  let geraet = $state('');
  let phase: 'wahl' | 'laeuft' | 'fertig' = $state('wahl');
  let art: Art = $state('training');
  let werte: number[] = $state([]);
  let fehler = $state(0);
  let versuch = $state(0);
  let letztes: Ergebnis | null = $state(null);

  $effect(() => { void (async () => { geraet = await geraetKennung(); liste = await ergebnisse(spiel); })(); });

  const b = $derived(bilanz(liste, geraet, massstab));
  const hatVortest = $derived(liste.some((e) => e.geraet === geraet && e.art === 'vortest'));
  const fmt = (v: number | null) => (v === null ? '–' : `${v.toFixed(massstab.nachkomma ?? 0)} ${massstab.einheit}`);

  function starten(a: Art) { tonBereit(); art = a; werte = []; fehler = 0; versuch = 0; phase = 'laeuft'; }
  /// wert: Zahl = Messwert, null = daneben, undefined = richtig ohne Messwert (z. B. bei Rot nicht getippt)
  async function fertig(wert: number | null | undefined) {
    if (wert === null) { fehler++; melde('falsch'); } else if (wert !== undefined) { werte.push(wert); melde('gut'); } else melde('tick');
    versuch++;
    if (werte.length >= versuche || versuch >= versuche * 3) {
      if (!werte.length) { phase = 'wahl'; return; }
      letztes = { spiel, art, wert: median(werte), zeit: Date.now(), geraet, details: { versuche: werte.length, fehler }, einheit: massstab.einheit, besser: massstab.besser };
      const frueher = liste.filter((e) => e.geraet === geraet).map((e) => e.wert);
      liste = await speichern(letztes);
      melde('ende');
      // neuer Bestwert auf diesem Gerät: kurz feiern
      if (frueher.length && (massstab.besser === 'kleiner' ? letztes.wert < Math.min(...frueher) : letztes.wert > Math.max(...frueher))) konfetti(90);
      phase = 'fertig';
    }
  }
</script>

{#if phase === 'laeuft'}
  <div class="lauf">
    <p class="leise stand" aria-live="polite">
      {art === 'vortest' ? 'Vortest' : art === 'nachtest' ? 'Nachtest' : 'Training'}{#if versuche > 1}&nbsp;· Versuch {Math.min(werte.length + 1, versuche)} von {versuche}{/if}
      {#if fehler}· {fehler} daneben{/if}
    </p>
    {#key versuch}{@render aufgabe(fertig, versuch)}{/key}
    <button class="knopf leise klein abbrechen" onclick={() => (phase = 'wahl')}>Abbrechen</button>
  </div>
{:else}
  <div class="wahl">
    {#if phase === 'fertig' && letztes}
      <section class="karte ergebnis" aria-live="polite">
        <p class="leise">Dein Ergebnis</p>
        <p class="gross zahl">{fmt(letztes.wert)}</p>
        <p class="leise">Mittelwert aus {werte.length} Versuchen{fehler ? `, ${fehler} daneben` : ''}.</p>
      </section>
    {/if}
    <p class="anleitung">{anleitung}</p>
    <div class="knoepfe">
      {#if !hatVortest}
        <button class="knopf" onclick={() => starten('vortest')}>Vortest starten</button>
        <p class="leise klein">Der Vortest misst deinen Ausgangswert. Danach trainierst du und vergleichst mit dem Nachtest.</p>
      {:else}
        <button class="knopf" onclick={() => starten('training')}>Trainieren</button>
        <button class="knopf leise" onclick={() => starten('nachtest')}>Nachtest</button>
      {/if}
    </div>
    {#if b.anzahl}
      <section class="karte bilanz">
        <h2>Bilanz auf diesem Gerät</h2>
        <dl>
          <div><dt>Vortest</dt><dd class="zahl">{fmt(b.vorher)}</dd></div>
          <div><dt>Zuletzt</dt><dd class="zahl">{fmt(b.nachher)}</dd></div>
          <div><dt>Bestes</dt><dd class="zahl">{fmt(b.bestes)}</dd></div>
          <div><dt>Veränderung</dt><dd class="zahl" class:gut={b.besser === true} class:schlecht={b.besser === false}>
            {b.aenderung === null ? '–' : `${b.aenderung > 0 ? '+' : ''}${b.aenderung.toFixed(0)} %`}</dd></div>
        </dl>
        <p class="leise klein">Das zeigt, wie du in genau dieser Aufgabe besser wirst. Ob sich das auf andere Fähigkeiten überträgt, ist wissenschaftlich nicht belegt. Zeiten sind nur auf demselben Gerät vergleichbar.</p>
      </section>
    {/if}
  </div>
{/if}

<style>
  .lauf { display: flex; flex-direction: column; flex: 1; gap: var(--a3); }
  .stand { margin: 0; text-align: center; }
  .abbrechen { align-self: center; }
  .wahl { display: flex; flex-direction: column; gap: var(--a4); }
  .anleitung { margin: 0; font-size: 18px; }
  .knoepfe { display: flex; flex-wrap: wrap; gap: var(--a2); align-items: center; }
  .klein { font-size: 14px; margin: 0; }
  .gross { font-size: 44px; font-weight: 700; margin: 0; }
  .ergebnis p { margin: 0; }
  h2 { font-size: 15px; margin: 0 0 var(--a2); color: var(--leise); }
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: var(--a3); margin: 0 0 var(--a3); }
  dt { color: var(--leise); font-size: 14px; } dd { margin: 0; font-size: 20px; font-weight: 600; }
  .gut { color: var(--gut); } .schlecht { color: var(--schlecht); }
</style>
