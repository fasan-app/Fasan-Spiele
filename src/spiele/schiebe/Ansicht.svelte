<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Schiebepuzzle. Tipp auf einen Stein in Reihe/Spalte der Lücke schiebt; Pfeiltasten bewegen den Stein in die Lücke. -->
<script lang="ts">
  import { t, tn } from '../../texte';
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import Werte from '../../ui/Werte.svelte';
  import { rekordWerte } from '../../ui/vorschalt';
  import { onDestroy } from 'svelte';
  import { Strom } from '../../kern/zufall';
  import { geschafft, rekord, zeitText, type Rekord } from '../../kern/rekorde';
  import { melde } from '../../ui/rueckmeldung';
  import { geloest, neu as neuBrett, tippe, type Schiebe } from './regeln';
  import { lesen, schreiben } from '../../kern/speicher';

  const st = Strom.frisch();
  let groesse = $state(4);
  const neu = (_: unknown) => neuBrett(st, groesse);
  let s: Schiebe = $state(neuBrett(st, 4));
  const N = $derived(s.n);
  void lesen<number>('schiebe/groesse').then((g) => { if (g) { groesse = g; s = neu(0); } void rekord(`schiebe-${groesse}`).then((r) => (rek = r)); });
  function waehle(g: number) { groesse = g; s = neu(0); fertig = false; start = 0; jetzt = 0; void schreiben('schiebe/groesse', g); void rekord(`schiebe-${g}`).then((r) => (rek = r)); }
  let rek: Rekord | null = $state(null), fertig = $state(false), start = 0, jetzt = $state(0), gestartet = $state(false);
  const uhr = setInterval(() => { if (start && !fertig) jetzt = Date.now() - start; }, 500);
  onDestroy(() => clearInterval(uhr));
  

  async function zug(i: number) {
    if (fertig) return;
    const n = tippe(s, i);
    if (!n) { melde('falsch'); return; }
    if (!start) start = Date.now();
    s = n; melde('tick');
    if (geloest(s)) { fertig = true; jetzt = Date.now() - start; melde('ende'); rek = (await geschafft(`schiebe-${groesse}`, s.zuege, jetzt)).r; }
  }
  function taste(e: KeyboardEvent) {
    const l = s.feld.indexOf(0);
    const m: Record<string, number> = { ArrowLeft: l + 1, ArrowRight: l - 1, ArrowUp: l + N, ArrowDown: l - N };
    const z = m[e.key];
    if (z === undefined) return;
    e.preventDefault();
    if (z >= 0 && z < N * N && (Math.abs(z - l) === N || Math.floor(z / N) === Math.floor(l / N))) void zug(z);
  }
  const pos = $derived(Object.fromEntries(s.feld.map((v, i) => [v, i])) as Record<number, number>);
</script>

<svelte:window onkeydown={(e) => gestartet && taste(e)} />
{#if !gestartet}
  <Vorschalt spielen={() => { s = neu(0); fertig = false; start = 0; jetzt = 0; gestartet = true; }}>
    {#snippet optionen()}<Wahl titel={t('bloecke.groesse')} werte={[3, 4, 5].map((g) => ({ wert: g, text: t('schiebe.groesse', g, g * g - 1) }))} bind:wert={groesse} onwahl={waehle} />{/snippet}
    {#snippet stand()}<Werte werte={rekordWerte(rek, t, true, zeitText)} />{/snippet}
  </Vorschalt>
{:else}
<div class="raetsel">
  <p class="status zahl" aria-live="polite">{fertig ? t('schiebe.geschafft', s.zuege, zeitText(jetzt)) : `${tn('allg.zuege', s.zuege)} · ${zeitText(jetzt)}`}</p>
  <div class="brett" style:--n={N}>
    {#each Array(N * N - 1) as _, k (k)}
      {@const v = k + 1}
      {@const i = pos[v]!}
      <button class="stein" class:richtig={i === v - 1} style:transform="translate({(i % N) * 100}%, {Math.floor(i / N) * 100}%)" onclick={() => zug(i)}>{v}</button>
    {/each}
  </div>
  <div class="leiste">
    <button class="knopf" class:leise={!fertig} onclick={() => { s = neu(0); fertig = false; start = 0; jetzt = 0; }}>{t('schiebe.neuMischen')}</button>
    <button class="knopf leise" onclick={() => (gestartet = false)}>{t('vorschalt.einstellungen')}</button>
  </div>
</div>
{/if}

<style>
  .raetsel { display: flex; flex-direction: column; align-items: center; gap: var(--a4); }
  .status { margin: 0; font-weight: 600; font-size: 18px; }
  .brett { position: relative; width: min(100%, 440px); aspect-ratio: 1; background: var(--flaeche2); border-radius: var(--r3); padding: 4px; }
  .stein { position: absolute; left: 4px; top: 4px; width: calc((100% - 8px) / var(--n)); height: calc((100% - 8px) / var(--n)); padding: 3px; border: none; background: none;
    font-size: clamp(20px, 6vw, 30px); font-weight: 700; cursor: pointer; transition: transform calc(var(--dauer) * 0.6) ease-out; color: var(--text); }
  .stein::before { content: ''; position: absolute; inset: 3px; border-radius: var(--r2); background: var(--flaeche); box-shadow: var(--material); z-index: -1; }
  .stein.richtig::before { background: color-mix(in srgb, var(--akzent) 18%, var(--flaeche)); }
  .brett { isolation: isolate; }
  .leiste { display: flex; gap: var(--a3); align-items: center; flex-wrap: wrap; justify-content: center; }
</style>
