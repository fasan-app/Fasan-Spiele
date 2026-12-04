<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – N-Back (2 zurück): Buchstaben erscheinen nacheinander. Tippe „Gleich“, wenn der aktuelle Buchstabe derselbe ist wie
     zwei davor. 22 Buchstaben, etwa ein Drittel Treffer. Wert = Anteil richtiger Entscheidungen in Prozent. -->
<script lang="ts">
  import { t } from '../../texte';
  import { onDestroy, untrack } from 'svelte';
  import { Strom } from '../../kern/zufall';
  import { melde } from '../../ui/rueckmeldung';
  let { fertig, n = 2 }: { fertig: (w: number | null | undefined) => void; n?: number } = $props();
  const N = untrack(() => n), LAENGE = 22, BUCH = 'BCDFGHKLMNPRST';
  const st = Strom.frisch();
  const folge: string[] = [];
  for (let i = 0; i < LAENGE; i++) {
    if (i >= N && st.bruch() < 0.33) folge.push(folge[i - N]!);
    else { let b: string; do b = BUCH[st.zahl(BUCH.length)]!; while (i >= N && b === folge[i - N]); folge.push(b); }
  }
  let i = $state(-1), zeigen = $state(false), gedrueckt = $state(false), rueck = $state(''), richtig = 0, bewertet = 0;
  const uhren: ReturnType<typeof setTimeout>[] = [];
  onDestroy(() => uhren.forEach(clearTimeout));
  function weiter() {
    if (i >= N) { const soll = folge[i] === folge[i - N]; bewertet++; if (soll === gedrueckt) richtig++; }
    i++; gedrueckt = false; rueck = '';
    if (i >= LAENGE) { fertig(Math.round((richtig / bewertet) * 100)); return; }
    zeigen = true; uhren.push(setTimeout(() => (zeigen = false), 1500)); uhren.push(setTimeout(weiter, 2500));
  }
  uhren.push(setTimeout(weiter, 800));
  function gleich() {
    if (i < N || gedrueckt) return;
    gedrueckt = true;
    const ok = folge[i] === folge[i - N];
    rueck = ok ? 'gut' : 'schlecht'; melde(ok ? 'gut' : 'falsch');
  }
</script>

<svelte:window onkeydown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); gleich(); } }} />
<div class="feld">
  <p class="leise">{i < 0 ? t('nback.gleich') : `${Math.min(i + 1, LAENGE)} / ${LAENGE}`}</p>
  <div class="buchstabe {rueck}" aria-live="assertive">{zeigen ? folge[i] : ''}</div>
  <button class="knopf gross" disabled={i < N} onpointerdown={gleich}>{t('nback.gleichWie', N)}</button>
</div>

<style>
  .feld { display: flex; flex-direction: column; align-items: center; gap: var(--a5); flex: 1; }
  .feld p { margin: 0; }
  .buchstabe { width: 180px; height: 180px; border-radius: var(--r3); background: var(--flaeche); display: grid; place-items: center; font-size: 96px; font-weight: 800; border: 4px solid transparent; }
  .buchstabe.gut { border-color: var(--gut); } .buchstabe.schlecht { border-color: var(--schlecht); }
  .gross { min-height: 64px; font-size: 20px; width: min(100%, 360px); }
</style>
