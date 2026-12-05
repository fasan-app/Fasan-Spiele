<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Wort raten: Buchstaben tippen; jeder Fehlversuch nimmt einem Ballon die Luft (statt Galgen). 8 Fehlversuche frei.
     Tastatur geht auch. Allein oder zu zweit: der andere denkt sich ein Wort aus. -->
<script lang="ts">
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Werte from '../../ui/Werte.svelte';
  import { t } from '../../texte';
  import { Strom } from '../../kern/zufall';
  import { lesen, schreiben } from '../../kern/speicher';
  import { melde } from '../../ui/rueckmeldung';
  import { WOERTER } from './woerter';
  const st = Strom.frisch();
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ'.split('');
  const LEBEN = 8;
  let wort = $state(WOERTER[st.zahl(WOERTER.length)]!), geraten: string[] = $state([]), eigenes = $state(''), eingabe = $state(false);
  let serie = $state(0), beste = $state(0), gestartet = $state(false);
  void lesen<number>('rekord/wortraten').then((b) => (beste = b ?? 0));
  const fehler = $derived(geraten.filter((b) => !wort.includes(b)).length);
  const gewonnen = $derived([...wort].every((b) => geraten.includes(b)));
  const verloren = $derived(fehler >= LEBEN);
  function rate(b: string) {
    if (geraten.includes(b) || gewonnen || verloren) return;
    geraten = [...geraten, b];
    melde(wort.includes(b) ? 'tick' : 'falsch');
    if ([...wort].every((x) => geraten.includes(x))) { melde('ende'); serie++; if (serie > beste) { beste = serie; void schreiben('rekord/wortraten', beste); } }
    else if (geraten.filter((x) => !wort.includes(x)).length >= LEBEN) serie = 0;
  }
  function neu(w?: string) { wort = w ?? WOERTER[st.zahl(WOERTER.length)]!; geraten = []; eingabe = false; eigenes = ''; }
</script>

<svelte:window onkeydown={(e) => { if (gestartet && !eingabe && e.key.length === 1) { const b = e.key.toUpperCase(); if (ABC.includes(b)) rate(b); } }} />
{#if !gestartet}
  <Vorschalt spielen={() => (gestartet = true)}>
    {#snippet stand()}<Werte werte={[{ wert: beste ? String(beste) : '–', text: t('vorschalt.besteSerie') }]} />{/snippet}
  </Vorschalt>
{:else}
<div class="spiel">
  {#if eingabe}
    <div class="karte eigen">
      <p>{t('wortraten.denkDirEinWort')}</p>
      <input type="password" autocomplete="off" bind:value={eigenes} maxlength="20" aria-label={t('wortraten.geheimesWort')} />
      <button class="knopf" disabled={!/^[A-Za-zÄÖÜäöü]{3,20}$/.test(eigenes)} onclick={() => neu(eigenes.toUpperCase())}>{t('wortraten.ratenLassen')}</button>
      <button class="knopf leise" onclick={() => (eingabe = false)}>{t('allg.abbrechen')}</button>
    </div>
  {:else}
    <svg viewBox="0 0 120 120" class="ballon" aria-label={t('wortraten.noch', LEBEN - fehler)}>
      <line x1="60" y1={60 - (LEBEN - fehler) + 12 + (LEBEN - fehler) * 4.5} x2="60" y2="118" stroke="var(--leise)" stroke-width="2" />
      <ellipse cx="60" cy={60 - (LEBEN - fehler)} rx={10 + (LEBEN - fehler) * 4} ry={12 + (LEBEN - fehler) * 4.5} fill="var(--akzent)" opacity={verloren ? 0.3 : 1} style="transition: all var(--dauer)" />
      <ellipse class="glanz" cx="60" cy={60 - (LEBEN - fehler)} rx={10 + (LEBEN - fehler) * 4} ry={12 + (LEBEN - fehler) * 4.5} opacity={verloren ? 0.3 : 1} style="transition: all var(--dauer)" />
    </svg>
    <p class="wort" aria-live="polite">{#each [...wort] as b, i (i)}<span class="b">{geraten.includes(b) || verloren ? b : ''}</span>{/each}</p>
    <p class="status">{gewonnen ? t('wortraten.richtig') : verloren ? t('wortraten.schade', wort) : t('wortraten.noch', LEBEN - fehler)}{serie > 1 ? ` · ${t('wortraten.folge', serie)}` : ''}</p>
    <div class="tasten">
      {#each ABC as b (b)}<button class="taste" disabled={geraten.includes(b) || gewonnen || verloren} class:treffer={geraten.includes(b) && wort.includes(b)} onclick={() => rate(b)}>{b}</button>{/each}
    </div>
    <div class="leiste">
      <button class="knopf" class:leise={!gewonnen && !verloren} onclick={() => neu()}>{t('wortraten.neuesWort')}</button>
      <button class="knopf leise" onclick={() => (eingabe = true)}>{t('wortraten.wortFuerAndere')}</button>
    </div>
    {#if beste}<p class="leise">{t('wortraten.serie', beste)}</p>{/if}
  {/if}
</div>
{/if}

<style>
  .spiel { display: flex; flex-direction: column; align-items: center; gap: var(--a3); }
  .ballon { width: 120px; height: 120px; }
  .wort { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin: 0; }
  .b { width: 28px; height: 40px; border-bottom: 3px solid var(--text); font-size: 26px; font-weight: 700; text-align: center; }
  .status { margin: 0; font-weight: 600; text-align: center; }
  .tasten { display: grid; grid-template-columns: repeat(auto-fill, minmax(40px, 1fr)); gap: 4px; width: min(100%, 520px); }
  .taste { min-height: 46px; border: none; border-radius: var(--r1); background: var(--flaeche); font-size: 18px; font-weight: 600; cursor: pointer; }
  .taste[disabled] { opacity: 0.3; cursor: default; }
  .taste.treffer { opacity: 1; background: color-mix(in srgb, var(--gut) 30%, var(--flaeche)); }
  .leiste { display: flex; gap: var(--a2); flex-wrap: wrap; justify-content: center; }
  .eigen { display: flex; flex-direction: column; gap: var(--a3); width: min(100%, 420px); }
  .eigen p { margin: 0; }
  .eigen input { min-height: var(--ziel); font-size: 20px; padding: 0 var(--a3); border-radius: var(--r1); border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); }
  p { margin: 0; }
</style>
