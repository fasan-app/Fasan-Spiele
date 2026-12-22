<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Ablauf für Trainingsspiele: Vortest → Training → Nachtest → Bilanz. Eine Messung = mehrere Versuche, Wert = Median.
     Ehrlich: Verbesserung gilt für genau diese Aufgabe und dieses Gerät. -->
<script lang="ts">
  import { konfetti } from './effekte';
  import type { Snippet } from 'svelte';
  import { bilanz, ergebnisse, geraetKennung, median, speichern, type Art, type Ergebnis, type Massstab } from '../kern/messung';
  import { melde, tonBereit, meldeEnde } from './rueckmeldung';
  import { einheit, zahl, prozent, t } from '../texte';
  import Vorschalt from './Vorschalt.svelte';
  import Werte from './Werte.svelte';

  let { spiel, massstab, versuche = 5, anleitung, platzFuer = [], optionen, aufgabe }: {
    spiel: string; massstab: Massstab; versuche?: number; anleitung: string;
    /** Andere Anleitungen derselben Seite: ihr Platz bleibt reserviert, damit beim Wechsel nichts springt. */
    platzFuer?: string[];
    /** Einstellungen des Spiels (z. B. Art und Stufe) für die Vorschaltseite. */
    optionen?: Snippet;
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

  // Spiel-Kennung vor dem ersten await lesen: so lädt die Bilanz neu, wenn eine Einstellung die Kennung ändert.
  $effect(() => { const s = spiel; void (async () => { geraet = await geraetKennung(); liste = await ergebnisse(s); })(); });

  const b = $derived(bilanz(liste, geraet, massstab));
  const hatVortest = $derived(liste.some((e) => e.geraet === geraet && e.art === 'vortest'));
  const fmt = (v: number | null) => (v === null ? '–' : `${zahl(v, massstab.nachkomma ?? 0)} ${einheit(massstab.einheit)}`);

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
      // neuer Bestwert auf diesem Gerät: kurz feiern; Schlusston erst nach dem Ton des letzten Versuchs
      const rekord = frueher.length > 0 && (massstab.besser === 'kleiner' ? letztes.wert < Math.min(...frueher) : letztes.wert > Math.max(...frueher));
      setTimeout(() => meldeEnde(rekord), 450);
      if (rekord) konfetti(90);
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
  <Vorschalt spielen={() => starten(hatVortest ? 'training' : 'vortest')} spielenText={t(hatVortest ? 'mess.trainieren' : 'mess.vortestStarten')} {optionen}>
    {#snippet stand()}
      {#if phase === 'fertig' && letztes}
        <div class="ergebnis" aria-live="polite">
          <span class="leise">{t('mess.ergebnis')}</span>
          <span class="gross zahl">{fmt(letztes.wert)}</span>
          <span class="leise klein">{t('mess.mittel', werte.length)}{fehler ? t('mess.daneben', fehler) : ''}.</span>
        </div>
      {/if}
      <Werte werte={[
        { wert: fmt(b.vorher), text: t('mess.vortest') }, { wert: fmt(b.nachher), text: t('mess.zuletzt') }, { wert: fmt(b.bestes), text: t('mess.bestes') },
        { wert: b.aenderung === null ? '–' : prozent(b.aenderung), text: t('mess.veraenderung'), ton: b.besser === true ? 'gut' : b.besser === false ? 'schlecht' : undefined },
      ]} />
      <p class="leise klein">{hatVortest ? t('mess.transfer') : t('mess.erklaerung')}</p>
    {/snippet}
    {#snippet zusatz()}
      <div class="anleitung"><p>{anleitung}</p>{#each platzFuer as a, i (i)}<p class="platz" aria-hidden="true">{a}</p>{/each}</div>
    {/snippet}
    {#snippet fuss()}
      {#if hatVortest}<button class="knopf leise neben" onclick={() => starten('nachtest')}>{t('mess.nachtest')}</button>{/if}
    {/snippet}
  </Vorschalt>
{/if}

<style>
  .lauf { display: flex; flex-direction: column; flex: 1; gap: var(--a3); }
  .stand { margin: 0; text-align: center; }
  .abbrechen { align-self: center; }
  .anleitung { display: grid; font-size: 17px; line-height: 1.45; }
  .anleitung > p { grid-area: 1 / 1; margin: 0; }
  .anleitung > .platz { visibility: hidden; }
  .klein { font-size: 14px; margin: 0; }
  .ergebnis { display: grid; gap: 2px; padding-bottom: var(--a2); border-bottom: 1px solid var(--linie); }
  .gross { font-size: 40px; font-weight: 700; line-height: 1.1; }
  .neben { flex: none; min-height: 56px; }
</style>
