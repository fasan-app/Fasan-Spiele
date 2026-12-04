<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Ton-Folge: Vier Felder leuchten mit eigenem Ton auf. Die Folge wird jede Runde um eins länger; nachspielen.
     Ein Fehler beendet die Messung. Wert = längste richtig nachgespielte Folge. Geht auch ohne Ton (Licht und Lage reichen). -->
<script lang="ts">
  import { t } from '../../texte';
  import { onDestroy } from 'svelte';
  import { Strom } from '../../kern/zufall';
  import { spieleTon, melde } from '../../ui/rueckmeldung';
  let { fertig }: { fertig: (w: number | null | undefined) => void } = $props();
  // Vier gut unterscheidbare Töne (Dur-Dreiklang plus Oktave), ein Ton je Feld – vorgemacht und nachgespielt identisch
  const FELDER = [{ f: 330, c: '#009E73' }, { f: 415, c: '#D55E00' }, { f: 494, c: '#E9B23C' }, { f: 659, c: '#0072B2' }];
  const TON = 0.4;
  const st = Strom.frisch();
  const folge: number[] = [st.zahl(4), st.zahl(4)];
  let an = $state(-1), phase: 'zeigen' | 'eingeben' | 'aus' = $state('zeigen'), pos = 0, laenge = $state(0);
  const uhren: ReturnType<typeof setTimeout>[] = [];
  onDestroy(() => uhren.forEach(clearTimeout));
  function zeige() {
    folge.push(st.zahl(4)); laenge = folge.length; pos = 0; phase = 'zeigen';
    const takt = Math.max(380, 700 - folge.length * 20);
    folge.forEach((f, i) => {
      uhren.push(setTimeout(() => { an = f; spieleTon(FELDER[f]!.f, Math.min(TON, takt / 1000 * 0.8)); }, 600 + i * takt));
      uhren.push(setTimeout(() => (an = -1), 600 + i * takt + takt * 0.7));
    });
    uhren.push(setTimeout(() => (phase = 'eingeben'), 600 + folge.length * takt));
  }
  zeige();
  function tippe(f: number) {
    if (phase !== 'eingeben') return;
    an = f; spieleTon(FELDER[f]!.f, TON); uhren.push(setTimeout(() => (an = -1), 250));
    if (f !== folge[pos]) { phase = 'aus'; melde('falsch'); uhren.push(setTimeout(() => fertig(folge.length - 1 >= 1 ? folge.length - 1 : null), 900)); return; }
    pos++;
    if (pos === folge.length) { phase = 'aus'; uhren.push(setTimeout(zeige, 700)); }
  }
</script>

<div class="feld">
  <p class="leise" aria-live="polite">{phase === 'zeigen' ? t('tonfolge.hoer', laenge) : phase === 'eingeben' ? t('tonfolge.nach') : '…'}</p>
  <div class="kreis">
    {#each FELDER as feld, i (i)}
      <button class="teil t{i}" class:an={an === i} style:--c={feld.c} aria-label={t('allg.feldNr', i + 1)} disabled={phase !== 'eingeben'} onpointerdown={() => tippe(i)}></button>
    {/each}
  </div>
</div>

<style>
  .feld { display: flex; flex-direction: column; align-items: center; gap: var(--a4); flex: 1; }
  .feld p { margin: 0; font-size: 18px; font-weight: 600; }
  .kreis { display: grid; grid-template-columns: 1fr 1fr; gap: var(--a3); width: min(100%, 380px); aspect-ratio: 1; }
  .teil { border: none; background: color-mix(in srgb, var(--c) 35%, var(--flaeche2)); cursor: pointer; transition: background 80ms, filter 80ms; touch-action: manipulation; }
  .teil[disabled] { cursor: default; }
  .t0 { border-radius: 100% 8px 8px 8px; } .t1 { border-radius: 8px 100% 8px 8px; } .t2 { border-radius: 8px 8px 8px 100%; } .t3 { border-radius: 8px 8px 100% 8px; }
  .teil.an { background: var(--c); filter: brightness(1.15); }
</style>
