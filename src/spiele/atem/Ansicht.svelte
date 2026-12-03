<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Atem-Kreis: Ein Kreis gibt langsames Atmen vor (Standard 6 Atemzüge je Minute: 5 s ein, 5 s aus). Kein Wettbewerb,
     keine Wertung, nur gezählte Minuten. Ehrlich: Langsames Atmen senkt kurzfristig den Blutdruck; Wirkung auf Angst eher klein. -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { anhaengen, lesen } from '../../kern/speicher';
  import { melde } from '../../ui/rueckmeldung';
  import { einst } from '../../app/einstellungen.svelte';

  const TAKTE = [[4, 6], [5, 5], [4, 7]] as const; // [ein, aus] in s
  let takt = $state(1), minuten = $state(3), laeuft = $state(false), rest = $state(0), ein = $state(true);
  let gesamt = $state(0);
  let wecker: ReturnType<typeof setInterval> | undefined, phaseT: ReturnType<typeof setTimeout> | undefined;
  void lesen<{ min: number }[]>('atem/sitzungen').then((l) => (gesamt = (l ?? []).reduce((a, x) => a + x.min, 0)));

  function phase(einatmen: boolean) {
    ein = einatmen;
    melde(einatmen ? 'tick' : 'setzen');
    const [e, a] = TAKTE[takt]!;
    phaseT = setTimeout(() => laeuft && phase(!einatmen), (einatmen ? e : a) * 1000);
  }
  function start() {
    laeuft = true; rest = minuten * 60;
    wecker = setInterval(() => { rest--; if (rest <= 0) void stop(true); }, 1000);
    ein = false; // Kreis startet klein, damit das erste Einatmen sichtbar wächst
    phaseT = setTimeout(() => phase(true), 60);
  }
  async function stop(fertig = false) {
    laeuft = false; clearInterval(wecker); clearTimeout(phaseT);
    const min = Math.round((minuten * 60 - Math.max(rest, 0)) / 60);
    if (min > 0) { await anhaengen('atem/sitzungen', { zeit: Date.now(), min }); gesamt += min; }
    if (fertig) melde('ende');
  }
  onDestroy(() => { clearInterval(wecker); clearTimeout(phaseT); });
  const dauer = $derived((ein ? TAKTE[takt]![0] : TAKTE[takt]![1]) * 1000);
</script>

<div class="atem">
  {#if !laeuft}
    <p class="anleitung">Atme mit dem Kreis: ein, wenn er wächst, aus, wenn er kleiner wird. Setz dich bequem hin.</p>
    <div class="reihe" role="radiogroup" aria-label="Takt">
      {#each TAKTE as [e, a], i (i)}
        <button role="radio" aria-checked={takt === i} class="option" onclick={() => (takt = i)}>{e} s ein · {a} s aus</button>
      {/each}
    </div>
    <div class="reihe" role="radiogroup" aria-label="Dauer">
      {#each [1, 3, 5, 10] as m (m)}
        <button role="radio" aria-checked={minuten === m} class="option" onclick={() => (minuten = m)}>{m} min</button>
      {/each}
    </div>
    <button class="knopf" onclick={start}>Beginnen</button>
    {#if gesamt}<p class="leise">Bisher {gesamt} Minuten geatmet.</p>{/if}
    <p class="leise klein">Langsames Atmen kann kurzfristig beruhigen und den Blutdruck senken. Es ersetzt keine Behandlung.</p>
  {:else}
    <div class="buehne" aria-live="polite">
      <div class="kreis" class:gross={ein} style:transition-duration={einst.weniger ? '0ms' : `${dauer}ms`}></div>
      <p class="wort">{ein ? 'Einatmen' : 'Ausatmen'}</p>
    </div>
    <p class="leise zahl">{Math.floor(rest / 60)}:{String(rest % 60).padStart(2, '0')}</p>
    <button class="knopf leise" onclick={() => stop()}>Beenden</button>
  {/if}
</div>

<style>
  .atem { display: flex; flex-direction: column; align-items: center; gap: var(--a4); flex: 1; text-align: center; }
  .anleitung { font-size: 18px; margin: 0; max-width: 480px; }
  .reihe { display: flex; flex-wrap: wrap; gap: var(--a2); justify-content: center; }
  .option { min-height: var(--ziel); padding: 0 var(--a4); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); cursor: pointer; }
  .option[aria-checked='true'] { border-color: var(--akzent); }
  .klein { font-size: 14px; max-width: 420px; margin: 0; }
  .buehne { position: relative; width: min(80vw, 360px); aspect-ratio: 1; display: grid; place-items: center; margin-top: var(--a4); }
  .kreis { position: absolute; width: 100%; height: 100%; border-radius: 50%; background: var(--akzent); opacity: 0.85;
    transform: scale(0.35); transition-property: transform; transition-timing-function: ease-in-out; }
  .kreis.gross { transform: scale(1); }
  .wort { position: relative; font-size: 24px; font-weight: 700; color: var(--auf-akzent); margin: 0; }
</style>
