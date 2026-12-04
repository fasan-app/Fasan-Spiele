<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Ablauf für Trainingsspiele: Vortest → Training → Nachtest → Bilanz. Eine Messung = mehrere Versuche, Wert = Median.
     Ehrlich: Verbesserung gilt für genau diese Aufgabe und dieses Gerät. -->
<script lang="ts">
  import { konfetti } from './effekte';
  import type { Snippet } from 'svelte';
  import { bilanz, ergebnisse, geraetKennung, median, speichern, type Art, type Ergebnis, type Massstab } from '../kern/messung';
  import { melde, tonBereit } from './rueckmeldung';
  import { einheit, format, t } from '../texte';

  let { spiel, massstab, versuche = 5, anleitung, platzFuer = [], aufgabe }: {
    spiel: string; massstab: Massstab; versuche?: number; anleitung: string;
    /** Andere Anleitungen derselben Seite: ihr Platz bleibt reserviert, damit beim Wechsel nichts springt. */
    platzFuer?: string[];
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
  const fmt = (v: number | null) => (v === null ? '–' : `${format(Number(v.toFixed(massstab.nachkomma ?? 0)))} ${einheit(massstab.einheit)}`);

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
      {t(`mess.${art}`)}{#if versuche > 1}&nbsp;· {t('mess.versuch', Math.min(werte.length + 1, versuche), versuche)}{/if}
      {#if fehler}· {t('ziele.daneben', fehler)}{/if}
    </p>
    {#key versuch}{@render aufgabe(fertig, versuch)}{/key}
    <button class="knopf leise klein abbrechen" onclick={() => (phase = 'wahl')}>{t('allg.abbrechen')}</button>
  </div>
{:else}
  <div class="wahl">
    {#if phase === 'fertig' && letztes}
      <section class="karte ergebnis" aria-live="polite">
        <p class="leise">{t('mess.ergebnis')}</p>
        <p class="gross zahl">{fmt(letztes.wert)}</p>
        <p class="leise">{t('mess.mittel', werte.length)}{fehler ? t('mess.daneben', fehler) : ''}.</p>
      </section>
    {/if}
    <div class="anleitung"><p>{anleitung}</p>{#each platzFuer as a, i (i)}<p class="platz" aria-hidden="true">{a}</p>{/each}</div>
    <div class="knoepfe">
      {#if !hatVortest}
        <button class="knopf" onclick={() => starten('vortest')}>{t('mess.vortestStarten')}</button>
        <p class="leise klein">{t('mess.erklaerung')}</p>
      {:else}
        <button class="knopf" onclick={() => starten('training')}>{t('mess.trainieren')}</button>
        <button class="knopf leise" onclick={() => starten('nachtest')}>{t('mess.nachtest')}</button>
      {/if}
    </div>
    {#if b.anzahl}
      <section class="karte bilanz">
        <h2>{t('mess.bilanz')}</h2>
        <dl>
          <div><dt>{t('mess.vortest')}</dt><dd class="zahl">{fmt(b.vorher)}</dd></div>
          <div><dt>{t('mess.zuletzt')}</dt><dd class="zahl">{fmt(b.nachher)}</dd></div>
          <div><dt>{t('mess.bestes')}</dt><dd class="zahl">{fmt(b.bestes)}</dd></div>
          <div><dt>{t('mess.veraenderung')}</dt><dd class="zahl" class:gut={b.besser === true} class:schlecht={b.besser === false}>
            {b.aenderung === null ? '–' : `${b.aenderung > 0 ? '+' : ''}${b.aenderung.toFixed(0)} %`}</dd></div>
        </dl>
        <p class="leise klein">{t('mess.transfer')}</p>
      </section>
    {/if}
  </div>
{/if}

<style>
  .lauf { display: flex; flex-direction: column; flex: 1; gap: var(--a3); }
  .stand { margin: 0; text-align: center; }
  .abbrechen { align-self: center; }
  .wahl { display: flex; flex-direction: column; gap: var(--a4); }
  .anleitung { display: grid; font-size: 18px; }
  .anleitung > p { grid-area: 1 / 1; margin: 0; }
  .anleitung > .platz { visibility: hidden; }
  .knoepfe { display: flex; flex-wrap: wrap; gap: var(--a2); align-items: center; }
  .klein { font-size: 14px; margin: 0; }
  .gross { font-size: 44px; font-weight: 700; margin: 0; }
  .ergebnis p { margin: 0; }
  h2 { font-size: 15px; margin: 0 0 var(--a2); color: var(--leise); }
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: var(--a3); margin: 0 0 var(--a3); }
  dt { color: var(--leise); font-size: 14px; } dd { margin: 0; font-size: 20px; font-weight: 600; }
  .gut { color: var(--gut); } .schlecht { color: var(--schlecht); }
</style>
