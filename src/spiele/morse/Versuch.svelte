<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Morsen lernen: Ein Zeichen wird als Punkte und Striche gezeigt und als Ton gespielt. Den passenden Buchstaben aus
     vier wählen. Anfangs nur häufige Buchstaben. Wert = Zeit bis zur richtigen Antwort. -->
<script lang="ts">
  import { t } from '../../texte';
  import { untrack } from 'svelte';
  import { Strom } from '../../kern/zufall';
  import { spieleTon } from '../../ui/rueckmeldung';
  let { fertig, stufe }: { fertig: (w: number | null | undefined) => void; stufe: number } = $props();
  const MORSE: Record<string, string> = { E: '.', T: '-', A: '.-', N: '-.', I: '..', M: '--', S: '...', O: '---', R: '.-.', D: '-..', U: '..-',
    K: '-.-', H: '....', G: '--.', W: '.--', L: '.-..', P: '.--.', F: '..-.', B: '-...', V: '...-', C: '-.-.', Y: '-.--', Z: '--..', X: '-..-', Q: '--.-', J: '.---' };
  const st = Strom.frisch();
  const pool = untrack(() => Object.keys(MORSE).slice(0, 8 + stufe * 6));
  const ziel = pool[st.zahl(pool.length)]!;
  const wahl = st.mische([ziel, ...st.mische(pool.filter((b) => b !== ziel)).slice(0, 3)]);
  const t0 = performance.now();
  let falsch = $state('');
  function abspielen() {
    let t = 0;
    for (const z of MORSE[ziel]!) { const d = z === '.' ? 0.12 : 0.36; setTimeout(() => spieleTon(660, d), t * 1000); t += d + 0.12; }
  }
  abspielen();
  function antworte(b: string) { if (falsch) return; if (b === ziel) fertig(Math.round(performance.now() - t0)); else { falsch = b; setTimeout(() => fertig(null), 1100); } }
</script>

<svelte:window onkeydown={(e) => { const b = e.key.toUpperCase(); if (wahl.includes(b)) antworte(b); }} />
<div class="feld">
  <p class="zeichen" aria-label={t('morse.morsezeichen')}>{#each MORSE[ziel]! as z, i (i)}<span class={z === '.' ? 'punkt' : 'strich'}></span>{/each}</p>
  <button class="knopf leise" onclick={abspielen}>{t('morse.nochEinmalHoeren')}</button>
  <div class="wahl">
    {#each wahl as b (b)}<button class="antwort" class:falsch={falsch === b} class:richtig={!!falsch && b === ziel} onclick={() => antworte(b)}>{b}</button>{/each}
  </div>
</div>

<style>
  .feld { display: flex; flex-direction: column; align-items: center; gap: var(--a4); flex: 1; }
  .zeichen { display: flex; gap: 14px; align-items: center; min-height: 80px; margin: var(--a4) 0 0; }
  .punkt { width: 24px; height: 24px; border-radius: 50%; background: var(--text); }
  .strich { width: 72px; height: 24px; border-radius: 12px; background: var(--text); }
  .wahl { display: grid; grid-template-columns: 1fr 1fr; gap: var(--a2); width: min(100%, 360px); }
  .antwort { min-height: 64px; font-size: 30px; font-weight: 700; border-radius: var(--r2); border: none; background: var(--flaeche); cursor: pointer; }
  .falsch { background: var(--schlecht); color: #fff; } .richtig { background: var(--gut); color: #fff; }
</style>
