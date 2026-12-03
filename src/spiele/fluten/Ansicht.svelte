<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Farben fluten. Farbknöpfe unten (mit Zeichen), Tasten 1–6, oder direkt ein Feld der gewünschten Farbe antippen. -->
<script lang="ts">
  import { Strom } from '../../kern/zufall';
  import { geschafft, rekord, type Rekord } from '../../kern/rekorde';
  import { melde } from '../../ui/rueckmeldung';
  import { SPIELFARBEN, ZEICHEN } from '../farben';
  import { fertig, neu, verloren, waehle, type Fluten } from './regeln';
  const st = Strom.frisch();
  let s: Fluten = $state(neu(st)), rek: Rekord | null = $state(null), zeichen = $state(false);
  void rekord('fluten').then((r) => (rek = r));
  async function farbe(f: number) {
    const n = waehle(s, f);
    if (!n) return;
    s = n; melde('tick');
    if (fertig(s)) { melde('ende'); rek = (await geschafft('fluten', s.zuege, null)).r; }
    else if (verloren(s)) melde('falsch');
  }
</script>

<svelte:window onkeydown={(e) => { const i = '123456'.indexOf(e.key); if (i >= 0) void farbe(i); }} />
<div class="spiel">
  <p class="status zahl" aria-live="polite">{fertig(s) ? `Geschafft in ${s.zuege} Zügen!` : verloren(s) ? 'Keine Züge mehr.' : `Züge ${s.zuege} von ${s.erlaubt}`}</p>
  <div class="brett" style:grid-template-columns="repeat({s.n}, 1fr)">
    {#each s.feld as f, i (i)}<button class="zelle" style:background={SPIELFARBEN[f]} tabindex="-1" aria-hidden="true" onclick={() => farbe(f)}>{zeichen ? ZEICHEN[f] : ''}</button>{/each}
  </div>
  <div class="wahl">
    {#each SPIELFARBEN.slice(0, s.farben) as c, i (i)}
      <button class="farbe" style:background={c} aria-label="Farbe {i + 1} {ZEICHEN[i]}" disabled={i === s.feld[0]} onclick={() => farbe(i)}>{ZEICHEN[i]}</button>
    {/each}
  </div>
  <div class="leiste">
    <button class="knopf" class:leise={!fertig(s) && !verloren(s)} onclick={() => (s = neu(st))}>Neues Brett</button>
    <label class="schalter"><input type="checkbox" bind:checked={zeichen} /> Zeichen im Brett</label>
  </div>
  {#if rek?.geloest}<p class="leise zahl">{rek.geloest} gelöst · bestes {rek.besteZuege} Züge</p>{/if}
</div>

<style>
  .spiel { display: flex; flex-direction: column; align-items: center; gap: var(--a3); }
  .status { margin: 0; font-weight: 600; font-size: 18px; }
  .brett { display: grid; width: min(100%, 440px, calc(100dvh - 330px)); aspect-ratio: 1; border-radius: var(--r2); overflow: hidden; }
  .zelle { border: none; padding: 0; color: #fff; font-size: 10px; cursor: pointer; transition: background var(--dauer); }
  .wahl { display: grid; grid-template-columns: repeat(6, 1fr); gap: var(--a2); width: min(100%, 440px); }
  .farbe { height: 52px; border-radius: var(--r2); border: 3px solid transparent; color: #fff; font-size: 20px; cursor: pointer; }
  .farbe[disabled] { border-color: var(--text); opacity: 0.6; cursor: default; }
  .leiste { display: flex; flex-wrap: wrap; gap: var(--a3); align-items: center; justify-content: center; }
  .schalter { display: flex; align-items: center; gap: var(--a2); min-height: var(--ziel); cursor: pointer; }
  .schalter input { width: 22px; height: 22px; accent-color: var(--akzent); }
  p { margin: 0; }
</style>
