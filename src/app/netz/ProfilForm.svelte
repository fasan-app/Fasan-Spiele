<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Profil anlegen (Name, Farbe) oder aus 12 Wörtern anmelden. Gleiche Bausteine auf der Profilseite, in der
     Vorschaltseite „Online“ und bei der Einladung. Nach dem Anlegen zeigt es zuerst die 12 Wörter mit Sicherungshinweis; erst
     „Ich habe sie notiert“ meldet `fertig`. Nichts geht ins Netz: das Profil entsteht nur auf diesem Gerät. -->
<script lang="ts">
  import { t, tn } from '../../texte';
  import { SPIELFARBEN } from '../../spiele/farben';
  import { netzText } from '../../netz/texte';
  import { profilAnlegen, profilWiederherstellen } from './netz.svelte';
  import Marke from './Marke.svelte';
  import Woerter from './Woerter.svelte';
  let { fertig, anlegenText, nameFeld = $bindable(''), knopfSichtbar = true, zeigtWoerter = $bindable(false) }: {
    fertig: () => void; anlegenText?: string; nameFeld?: string; knopfSichtbar?: boolean; zeigtWoerter?: boolean;
  } = $props();

  // Zufällige Anfangsfarbe, damit zwei neue Profile in einem Raum sich gleich unterscheiden (Okabe-Ito, Farbe plus Zeichen)
  let farbe = $state(crypto.getRandomValues(new Uint32Array(1))[0]! % SPIELFARBEN.length), woerter = $state<string | null>(null), arbeitet = $state(false), fehler = $state(''), wieder = $state(''), wiederAn = $state(false), wiederInfo = $state('');

  /// Auch von außen auslösbar (Vorschaltseite: der feste Hauptknopf unten legt das Profil an).
  export async function anlegen(): Promise<void> {
    if (arbeitet) return;
    arbeitet = true; fehler = '';
    try {
      const w = await profilAnlegen(nameFeld.trim() || t('profil.standardName'), farbe);
      if (w === null) fehler = netzText('vorhanden'); else { woerter = w; zeigtWoerter = true; }
    } finally { arbeitet = false; }
  }
  async function anmelden() {
    if (arbeitet) return;
    arbeitet = true; fehler = ''; wiederInfo = t('profil.wiederLaeuft');
    try {
      const r = await profilWiederherstellen(wieder);
      wiederInfo = '';
      if (!r.ok) fehler = netzText(r.grund); else { wieder = ''; wiederInfo = tn2(r.raeume); fertig(); }
    } finally { arbeitet = false; }
  }
  const tn2 = (n: number) => tn('profil.raeume', n);
  const weiter = () => { woerter = null; zeigtWoerter = false; fertig(); };
  /// „Ich habe sie notiert“ von außen (Vorschaltseite: der feste Hauptknopf unten)
  export function bestaetigen(): void { if (woerter) weiter(); }
</script>

{#if woerter}
  <Woerter {woerter} fertig={knopfSichtbar ? weiter : undefined} />
{:else}
  <div class="form">
    <label class="feld"><span>{t('profil.name')}</span>
      <input type="text" bind:value={nameFeld} maxlength="40" placeholder={t('profil.namePlatz')} autocomplete="nickname" autocapitalize="words" /></label>
    <div class="feld"><span id="pf-farbe">{t('profil.farbe')}</span>
      <div class="farben" role="radiogroup" aria-labelledby="pf-farbe">
        {#each SPIELFARBEN as _, i (i)}
          <button type="button" role="radio" aria-checked={farbe === i} aria-label={t('profil.farbeN', i + 1)} class:an={farbe === i} onclick={() => (farbe = i)}><Marke farbe={i} /></button>
        {/each}
      </div>
    </div>
    {#if knopfSichtbar}<button class="knopf" disabled={arbeitet} onclick={anlegen}>{anlegenText ?? t('profil.anlegen')}</button>{/if}

    <button class="wiederlink" type="button" aria-expanded={wiederAn} onclick={() => (wiederAn = !wiederAn)}>{t('profil.wiederTitel')}</button>
    {#if wiederAn}
      <div class="wieder">
        <p class="leise klein">{t('profil.wiederText')}</p>
        <textarea rows="3" bind:value={wieder} placeholder={t('profil.wiederPlatz')} autocomplete="off" autocapitalize="none" spellcheck="false" data-geheim></textarea>
        <button class="knopf" disabled={arbeitet || !wieder.trim()} onclick={anmelden}>{t('profil.wiederKnopf')}</button>
      </div>
    {/if}
    <p class="meldung" class:fehler role="status">{fehler || wiederInfo}</p>
  </div>
{/if}

<style>
  .form { display: grid; gap: var(--a3); }
  .feld { display: grid; gap: var(--a2); }
  .feld > span { font-size: 15px; font-weight: 600; color: var(--leise); }
  input, textarea { font: inherit; font-size: 16px; min-height: var(--ziel); padding: 0 var(--a3); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); width: 100%; box-sizing: border-box; }
  textarea { padding: var(--a2) var(--a3); resize: none; }
  .farben { display: flex; gap: var(--a2); flex-wrap: wrap; }
  .farben button { width: var(--ziel); height: var(--ziel); border-radius: 50%; border: 2px solid var(--linie); background: var(--flaeche); display: grid; place-items: center; cursor: pointer; padding: 0; }
  .farben button.an { border-color: var(--akzent); box-shadow: 0 0 0 2px var(--akzent); }
  .wiederlink { justify-self: start; background: none; border: 0; color: var(--akzent); font-weight: 600; min-height: var(--ziel); padding: 0; cursor: pointer; }
  .wieder { display: grid; gap: var(--a2); }
  .klein { font-size: 14px; margin: 0; }
  /* feste Höhe: Meldungen schieben nichts */
  .meldung { margin: 0; min-height: 20px; font-size: 14px; color: var(--leise); }
  .meldung.fehler { color: var(--schlecht); }
</style>
