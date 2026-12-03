<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Lichter-Puzzle. Tippen schaltet Lampe und Nachbarn. Ziel: alle aus. Tastatur: Pfeile und Eingabe. -->
<script lang="ts">
  import { Strom } from '../../kern/zufall';
  import { geschafft, rekord, type Rekord } from '../../kern/rekorde';
  import { melde } from '../../ui/rueckmeldung';
  import { N, druecke, geloest, neu, type Lichter } from './regeln';

  const st = Strom.frisch();
  let s: Lichter = $state(neu(st));
  let rek: Rekord | null = $state(null);
  let fokus = $state(12);
  let fertig = $state(false);
  void rekord('lichter').then((r) => (rek = r));

  async function tippe(i: number) {
    if (fertig) return;
    s = { ...s, an: druecke(s.an, i), zuege: s.zuege + 1 };
    melde('tick');
    if (geloest(s)) { fertig = true; melde('ende'); rek = (await geschafft('lichter', s.zuege, null)).r; }
  }
  function taste(e: KeyboardEvent) {
    const m: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N };
    if (e.key in m) { fokus = (fokus + m[e.key]! + N * N) % (N * N); e.preventDefault(); (document.getElementById(`l${fokus}`) as HTMLElement)?.focus(); }
  }
</script>

<div class="raetsel">
  <p class="status" aria-live="polite">{fertig ? `Geschafft in ${s.zuege} Zügen!` : `Alle Lichter ausschalten · ${s.zuege} Züge`}</p>
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div class="gitter" role="grid" tabindex="-1" onkeydown={taste}>
    {#each s.an as an, i (i)}
      <button id="l{i}" class="lampe" class:an aria-pressed={an} aria-label="Lampe {Math.floor(i / N) + 1}, {i % N + 1}" tabindex={i === fokus ? 0 : -1} onclick={() => tippe(i)}></button>
    {/each}
  </div>
  <div class="leiste">
    <button class="knopf" class:leise={!fertig} onclick={() => { s = neu(st); fertig = false; }}>Neues Rätsel</button>
    {#if rek?.geloest}<span class="leise">{rek.geloest} gelöst · bestes {rek.besteZuege} Züge</span>{/if}
  </div>
</div>

<style>
  .raetsel { display: flex; flex-direction: column; align-items: center; gap: var(--a4); }
  .status { margin: 0; font-weight: 600; font-size: 18px; }
  .gitter { display: grid; grid-template-columns: repeat(5, 1fr); gap: var(--a2); width: min(100%, 440px); }
  .lampe { aspect-ratio: 1; border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); cursor: pointer; transition: background var(--dauer), box-shadow var(--dauer); }
  .lampe.an { background: #E9B23C; border-color: #E9B23C; box-shadow: 0 0 18px #E9B23C88; }
  .leiste { display: flex; gap: var(--a3); align-items: center; flex-wrap: wrap; justify-content: center; }
</style>
