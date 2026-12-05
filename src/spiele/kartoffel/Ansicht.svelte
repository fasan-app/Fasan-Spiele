<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Heiße Kartoffel: Ein Handy geht reihum. Wer es hält, löst eine kleine Aufgabe (Tippe das Zeichen) und gibt
     weiter. Die Zündschnur ist verdeckt (8–25 s, Krypto-Zufall); wer das Handy beim Platzen hält, bekommt einen Punkt Minus. -->
<script lang="ts">
  import Vorschalt from '../../ui/Vorschalt.svelte';
  import Wahl from '../../ui/Wahl.svelte';
  import { t } from '../../texte';
  import { melde, tonBereit, spieleTon } from '../../ui/rueckmeldung';
  import { zufallsBytes } from '../../kern/zufall';
  const ZEICHEN = ['●', '■', '▲', '◆'];
  let anzahl = $state(4), namen: string[] = $state([1, 2, 3, 4, 5, 6, 7, 8].map((n) => t('gr.spieler', n)));
  let minus: number[] = $state([]), dran = $state(0), aufgabe = $state(0), phase: 'wahl' | 'laeuft' | 'geplatzt' = $state('wahl');
  let ende = 0, ticker = 0;
  // gleichverteilt ohne Schieflage: Werte oberhalb des größten Vielfachen von n verwerfen
  const zahl = (n: number) => { const grenze = Math.floor(2 ** 32 / n) * n;
    for (;;) { const b = zufallsBytes(4), v = (((b[0]! << 24) | (b[1]! << 16) | (b[2]! << 8) | b[3]!) >>> 0); if (v < grenze) return v % n; } };

  function runde() {
    tonBereit(); phase = 'laeuft'; aufgabe = zahl(4);
    ende = performance.now() + 8000 + zahl(17000);
    const tick = () => {
      const rest = ende - performance.now();
      if (rest <= 0) { phase = 'geplatzt'; minus[dran] = (minus[dran] ?? 0) + 1; melde('falsch'); spieleTon(110, 0.6); return; }
      spieleTon(rest < 4000 ? 1100 : 800, 0.04);
      ticker = window.setTimeout(tick, Math.max(140, Math.min(700, rest / 8)));
    };
    tick();
  }
  function start() { minus = Array(anzahl).fill(0); dran = zahl(anzahl); runde(); }
  function weiter(k: number) {
    if (phase !== 'laeuft') return;
    if (k !== aufgabe) { melde('falsch'); return; }
    melde('tick'); dran = (dran + 1) % anzahl; aufgabe = zahl(4);
  }
  $effect(() => () => clearTimeout(ticker));
</script>

{#if phase === 'wahl'}
  <Vorschalt spielen={start} spielenText={t('arcade.los')}>
    {#snippet optionen()}
      <Wahl titel={t('kartoffel.mitspieler')} werte={[2, 3, 4, 5, 6, 7, 8].map((n) => ({ wert: n, text: String(n) }))} bind:wert={anzahl} merke="wahl/kartoffel"
         />
      <!-- immer Platz für 8 Namen: mehr oder weniger Mitspieler verschieben nichts -->
      <div class="namen">{#each Array(8) as _, i (i)}<input class:aus={i >= anzahl} inert={i >= anzahl} aria-label={t('kartoffel.name', i + 1)} bind:value={namen[i]} maxlength="16" />{/each}</div>
      <p class="leise">{t('kartoffel.setztEuchImKreis')}</p>
    {/snippet}
  </Vorschalt>
{:else}
  <div class="feld spielflaeche" class:geplatzt={phase === 'geplatzt'}>
    {#if phase === 'laeuft'}
      <p class="dran">{namen[dran]}</p>
      <p class="leise">{t('kartoffel.tippe')} <span class="ziel">{ZEICHEN[aufgabe]}</span> {t('kartoffel.undGibWeiter')}</p>
      <div class="tasten">{#each ZEICHEN as z, k (z)}<button onpointerdown={(e) => { e.preventDefault(); weiter(k); }} aria-label={t('kartoffel.zeichen', k + 1)}>{z}</button>{/each}</div>
    {:else}
      <p class="boom">{t('kartoffel.geplatzt')}</p>
      <p class="dran">{t('kartoffel.bei', namen[dran]!)}</p>
      <ol class="stand">{#each namen.slice(0, anzahl) as n, i (i)}<li>{n}: {minus[i] ? `−${minus[i]}` : '0'}</li>{/each}</ol>
      <div class="reihe"><button class="knopf" onclick={runde}>{t('quiz.naechsteRunde')}</button><button class="knopf leise" onclick={() => (phase = 'wahl')}>{t('vorschalt.einstellungen')}</button></div>
    {/if}
  </div>
{/if}

<style>
  .namen input.aus { visibility: hidden; }
  .namen { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: var(--a2); }
  .namen input { min-height: var(--ziel); border-radius: var(--r1); border: 1px solid var(--linie); background: var(--flaeche); color: var(--text); padding: 0 var(--a3); font: inherit; }
  .feld { flex: 1; min-height: 60dvh; display: grid; place-content: center; justify-items: center; gap: var(--a3); text-align: center; border-radius: var(--r3);
    background: radial-gradient(circle at 50% 40%, #E9B23C33, transparent 60%), var(--flaeche); padding: var(--a4); }
  .feld.geplatzt { background: radial-gradient(circle at 50% 40%, #E5484D55, transparent 65%), var(--flaeche); }
  .dran { font-size: 30px; font-weight: 800; margin: 0; }
  .ziel { font-size: 28px; color: var(--akzent); }
  .tasten { display: grid; grid-template-columns: repeat(2, 110px); gap: var(--a3); }
  .tasten button { height: 110px; font-size: 48px; border-radius: var(--r3); border: 0; background: var(--flaeche2); color: var(--text); cursor: pointer; }
  .tasten button:active { transform: scale(.96); }
  .boom { font-size: 48px; font-weight: 900; color: #E5484D; margin: 0; }
  .stand { text-align: left; margin: 0; }
  .reihe { display: flex; gap: var(--a2); flex-wrap: wrap; justify-content: center; }
</style>
