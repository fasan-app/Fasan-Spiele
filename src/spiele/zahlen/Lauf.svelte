<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Zahlen merken (Zahlenspanne): Ziffern erscheinen einzeln (1 je Sekunde), danach in derselben Reihenfolge eingeben.
     Start mit 3 Ziffern; richtig → eine mehr; zweimal falsch bei derselben Länge → Ende. Wert = längste richtige Folge. -->
<script lang="ts">
  import { t } from '../../texte';
  import { onDestroy } from 'svelte';
  import { Strom } from '../../kern/zufall';
  import { melde } from '../../ui/rueckmeldung';
  let { fertig }: { fertig: (w: number | null | undefined) => void } = $props();
  const st = Strom.frisch();
  let laenge = $state(3), folge: number[] = $state([]), zeige = $state(-1), eingabe: number[] = $state([]);
  let phase: 'zeigen' | 'eingeben' | 'rueck' = $state('zeigen'), richtig = $state(false);
  let besteLaenge = 0, fehlerHier = 0;
  const timer: ReturnType<typeof setTimeout>[] = [];
  onDestroy(() => timer.forEach(clearTimeout));

  function runde() {
    folge = Array.from({ length: laenge }, () => st.zahl(10));
    eingabe = []; phase = 'zeigen'; zeige = -1;
    folge.forEach((_, i) => {
      timer.push(setTimeout(() => (zeige = i), 600 + i * 1000));
      timer.push(setTimeout(() => (zeige = -1), 600 + i * 1000 + 750));
    });
    timer.push(setTimeout(() => (phase = 'eingeben'), 600 + laenge * 1000));
  }
  runde();

  function tippe(z: number) {
    if (phase !== 'eingeben') return;
    eingabe.push(z); melde('setzen');
    if (eingabe.length < folge.length) return;
    richtig = eingabe.every((v, i) => v === folge[i]);
    phase = 'rueck';
    if (richtig) { besteLaenge = laenge; laenge++; fehlerHier = 0; } else fehlerHier++;
    timer.push(setTimeout(() => {
      if (fehlerHier >= 2 || laenge > 14) fertig(besteLaenge || null); else runde();
    }, 1100));
  }
  function taste(e: KeyboardEvent) {
    if (/^[0-9]$/.test(e.key)) tippe(Number(e.key));
    else if (e.key === 'Backspace' && phase === 'eingeben') eingabe.pop();
  }
</script>

<svelte:window onkeydown={taste} />
<div class="feld">
  <p class="leise">{t('zahlen.ziffernAnzahl', laenge)}</p>
  <div class="anzeige zahl" aria-live="assertive">
    {#if phase === 'zeigen'}{zeige >= 0 ? folge[zeige] : ''}
    {:else if phase === 'rueck'}<span class={richtig ? 'gut' : 'schlecht'}>{richtig ? t('quiz.richtig') : folge.join(' ')}</span>
    {:else}{eingabe.join(' ') || '…'}{/if}
  </div>
  <div class="tasten" aria-label={t('zahlen.ziffern')}>
    {#each [1, 2, 3, 4, 5, 6, 7, 8, 9] as z (z)}<button class="taste" disabled={phase !== 'eingeben'} onclick={() => tippe(z)}>{z}</button>{/each}
    <button class="taste leise" disabled={phase !== 'eingeben' || !eingabe.length} onclick={() => eingabe.pop()} aria-label={t('zahlen.loeschen')}>⌫</button>
    <button class="taste" disabled={phase !== 'eingeben'} onclick={() => tippe(0)}>0</button>
  </div>
</div>

<style>
  .feld { display: flex; flex-direction: column; align-items: center; gap: var(--a3); flex: 1; }
  .feld p { margin: 0; }
  .anzeige { min-height: 96px; font-size: 64px; font-weight: 700; display: grid; place-items: center; text-align: center; }
  .anzeige span { font-size: 40px; }
  .gut { color: var(--gut); } .schlecht { color: var(--schlecht); }
  .tasten { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--a2); width: min(100%, 360px); }
  .taste { min-height: 64px; font-size: 26px; font-weight: 600; border-radius: var(--r2); border: none; background: var(--flaeche); cursor: pointer; touch-action: manipulation; }
  .taste:nth-child(10) { grid-column: 1; }
  .taste[disabled] { opacity: 0.4; cursor: default; }
</style>
