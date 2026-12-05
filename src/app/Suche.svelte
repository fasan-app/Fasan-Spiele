<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Suche (#/suche): findet nach Name, Kurzbeschreibung und Kategorie, ohne Groß/Klein und Akzente.
     Das Feld steht fest oben; die Trefferliste wächst darunter, das Feld selbst verschiebt sich nie. -->
<script lang="ts">
  import { SPIELE, KATEGORIEN } from '../spiele/katalog';
  import SpielListe from './SpielListe.svelte';
  import { nutzerdaten, zwischenstand, type Nutzerdaten } from './sammlungen';
  import { t, tn } from '../texte';
  import { uebergangFertig } from '../ui/effekte';
  let d = $state<Nutzerdaten | null>(zwischenstand());
  void nutzerdaten().then((n) => (d = n));
  let frage = $state('');
  const ohne = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const treffer = $derived.by(() => {
    const f = ohne(frage.trim());
    if (!f) return [];
    const punkte = (s: (typeof SPIELE)[number]) => ohne(s.name).startsWith(f) ? 3 : ohne(s.name).includes(f) ? 2 : ohne(KATEGORIEN[s.kategorie]).includes(f) ? 1 : ohne(s.kurz).includes(f) ? 0.5 : 0;
    return SPIELE.map((s) => [s, punkte(s)] as const).filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1] || a[0].name.localeCompare(b[0].name)).map(([s]) => s);
  });
  let feld: HTMLInputElement | undefined = $state();
  // erst nach dem Seitenübergang fokussieren (Tastatur verschiebt sonst die Ansicht mitten im Überblenden)
  $effect(() => { const f = feld; void uebergangFertig().then(() => f?.focus({ preventScroll: true })); });
</script>


  <a class="zurueck" href="#/"><span class="pfeil" aria-hidden="true">‹</span>{t('nav.spiele')}</a>
  <label class="feld">
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5" /></svg>
    <input bind:this={feld} bind:value={frage} type="search" enterkeyhint="search" autocomplete="off" aria-label={t('suche.feld')} placeholder={t('suche.feld')} />
  </label>
  <p class="hinweis" aria-live="polite">{!frage.trim() ? t('suche.leer') : treffer.length ? tn('start.spiele', treffer.length) : t('suche.keinTreffer', frage.trim())}</p>
  {#if d && treffer.length}<SpielListe spiele={treffer} daten={d} />{/if}


<style>
  .pfeil { font-size: 22px; line-height: 1; margin-right: 6px; }
  .zurueck { display: inline-flex; align-items: center; min-height: var(--ziel); padding-right: var(--a3); color: var(--akzent); font-weight: 600; text-decoration: none; }
  .feld { display: flex; align-items: center; gap: var(--a2); background: var(--flaeche); border-radius: var(--r2); padding: 0 var(--a3);
    box-shadow: inset 0 0 0 1.5px var(--linie); color: var(--leise); }
  .feld:focus-within { box-shadow: inset 0 0 0 2px var(--akzent); }
  input { flex: 1; min-width: 0; min-height: 52px; border: 0; background: none; color: var(--text); font: inherit; font-size: 18px; outline: none; }
  .hinweis { color: var(--leise); margin: var(--a3) var(--a1); font-size: 15px; min-height: 3em; }
</style>
