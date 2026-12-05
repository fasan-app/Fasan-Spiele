<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Leuchtfelder (Blockspanne, angelehnt an den Corsi-Test): Felder leuchten nacheinander auf, danach in derselben
     Reihenfolge antippen. Start mit 3; richtig → eins mehr; zweimal falsch bei gleicher Länge → Ende. Wert = längste Folge. -->
<script lang="ts">
  import { t } from '../../texte';
  import { onDestroy } from 'svelte';
  import { Strom } from '../../kern/zufall';
  import { melde, spieleKlang } from '../../ui/rueckmeldung';
  let { fertig }: { fertig: (w: number | null | undefined) => void } = $props();
  const st = Strom.frisch();
  let laenge = $state(3), folge: number[] = [], leucht = $state(-1), eingabe: number[] = $state([]);
  let phase: 'zeigen' | 'eingeben' | 'rueck' = $state('zeigen'), richtig = $state(false), blitz = $state(-1);
  let beste = 0, fehlerHier = 0;
  const uhren: ReturnType<typeof setTimeout>[] = [];
  onDestroy(() => uhren.forEach(clearTimeout));
  function runde() {
    folge = [];
    while (folge.length < laenge) { const f = st.zahl(9); if (f !== folge[folge.length - 1]) folge.push(f); }
    eingabe = []; phase = 'zeigen';
    folge.forEach((f, i) => { uhren.push(setTimeout(() => (leucht = f), 700 + i * 900)); uhren.push(setTimeout(() => (leucht = -1), 700 + i * 900 + 600)); });
    uhren.push(setTimeout(() => (phase = 'eingeben'), 700 + laenge * 900));
  }
  runde();
  function tippe(f: number) {
    if (phase !== 'eingeben') return;
    eingabe.push(f); blitz = f; spieleKlang('stift', 0.8, 0.85 + f * 0.12); uhren.push(setTimeout(() => (blitz = -1), 180));
    const k = eingabe.length - 1;
    if (eingabe[k] !== folge[k] || eingabe.length === folge.length) {
      richtig = eingabe.length === folge.length && eingabe.every((v, i) => v === folge[i]);
      phase = 'rueck';
      if (richtig) { beste = laenge; laenge++; fehlerHier = 0; } else fehlerHier++;
      uhren.push(setTimeout(() => { if (fehlerHier >= 2 || laenge > 12) fertig(beste || null); else runde(); }, 1000));
    }
  }
</script>

<div class="feld">
  <p class="leise" aria-live="polite">{phase === 'zeigen' ? t('leuchtfelder.merken', laenge) : phase === 'eingeben' ? t('leuchtfelder.jetzt') : richtig ? t('quiz.richtig') : t('leuchtfelder.falsch')}</p>
  <div class="gitter">
    {#each Array(9) as _, f (f)}
      <button class="block material" class:an={leucht === f || blitz === f} disabled={phase !== 'eingeben'} aria-label={t('allg.feldNr', f + 1)} onclick={() => tippe(f)}></button>
    {/each}
  </div>
</div>

<style>
  .feld { display: flex; flex-direction: column; align-items: center; gap: var(--a4); flex: 1; }
  .feld p { margin: 0; font-size: 18px; font-weight: 600; }
  .gitter { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--a3); width: min(100%, 380px); }
  .block { aspect-ratio: 1; border: none; border-radius: var(--r2); background: var(--flaeche); cursor: pointer; transition: background 120ms; }
  .block[disabled] { cursor: default; }
  .block.an { background: var(--akzent); }
</style>
