<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Einstellungen: Stil, Hell/Dunkel, Akzent, Ton, Vibration, Bewegung. Wirkt sofort. -->
<script lang="ts">
  import { einst, aendern, type Stil } from './einstellungen.svelte';
  import { melde } from '../ui/rueckmeldung';
  const STILE: [Stil, string, string][] = [
    ['ruhe', 'Ruhe', 'Hell, ruhig, viel Luft'], ['spieltisch', 'Spieltisch', 'Dunkel oder Filz, warm'], ['bauhaus', 'Bauhaus', 'Klare Formen, Grundfarben'],
  ];
  const AKZENTE = [null, '#C2410C', '#0072B2', '#009E73', '#8E44AD', '#B3261E', '#E9B23C'];
  const vibrationMoeglich = typeof navigator.vibrate === 'function' || /iP(hone|ad)/.test(navigator.userAgent);
</script>

<main>
  <header>
    <a class="knopf leise klein" href="#/">‹ Zurück</a>
    <h1>Stil und Rückmeldung</h1>
  </header>

  <section class="karte">
    <h2>Stil</h2>
    <div class="wahl" role="radiogroup" aria-label="Stil">
      {#each STILE as [id, name, text] (id)}
        <button role="radio" aria-checked={einst.stil === id} class="option" onclick={() => aendern({ stil: id })}>
          <strong>{name}</strong><span class="leise">{text}</span>
        </button>
      {/each}
    </div>
    <h2>Helligkeit</h2>
    <div class="reihe" role="radiogroup" aria-label="Helligkeit">
      {#each [['system', 'Wie das Gerät'], ['hell', 'Hell'], ['dunkel', 'Dunkel']] as [id, name] (id)}
        <button role="radio" aria-checked={einst.hell === id} class="option klein"
          onclick={() => aendern({ hell: id as 'system' | 'hell' | 'dunkel' })}>{name}</button>
      {/each}
    </div>
    <h2>Akzentfarbe</h2>
    <div class="reihe" role="radiogroup" aria-label="Akzentfarbe">
      {#each AKZENTE as a (a)}
        <button role="radio" aria-checked={einst.akzent === a} class="farbe" aria-label={a ?? 'Wie der Stil'}
          style:background={a ?? 'transparent'} onclick={() => aendern({ akzent: a })}>{a ? '' : 'Stil'}</button>
      {/each}
    </div>
  </section>

  <section class="karte">
    <h2>Rückmeldung</h2>
    <label class="schalter"><input type="checkbox" checked={einst.ton} onchange={(e) => { void aendern({ ton: e.currentTarget.checked }); melde('tick'); }} /> Töne</label>
    <label class="schalter"><input type="checkbox" checked={einst.vibration} onchange={(e) => { void aendern({ vibration: e.currentTarget.checked }); melde('tick'); }} /> Vibration</label>
    {#if !vibrationMoeglich}<p class="leise">Dieser Browser kann nicht vibrieren. Alles wird zusätzlich angezeigt.</p>{/if}
    <label class="schalter"><input type="checkbox" checked={einst.weniger} onchange={(e) => aendern({ weniger: e.currentTarget.checked })} /> Weniger Bewegung</label>
    <p class="leise">Töne folgen dem Stummschalter deines Handys.</p>
  </section>
</main>

<style>
  main { max-width: 720px; margin: 0 auto; padding: var(--a2) var(--a4) var(--a6); }
  header { display: flex; align-items: center; gap: var(--a3); margin-bottom: var(--a3); }
  h1 { font-size: 20px; margin: 0; }
  h2 { font-size: 15px; margin: var(--a4) 0 var(--a2); color: var(--leise); }
  h2:first-child { margin-top: 0; }
  section { margin-bottom: var(--a4); }
  .wahl { display: grid; gap: var(--a2); grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); }
  .reihe { display: flex; flex-wrap: wrap; gap: var(--a2); }
  .option { min-height: var(--ziel); text-align: left; padding: var(--a3); border-radius: var(--r2); border: 2px solid var(--linie);
    background: var(--flaeche2); cursor: pointer; display: flex; flex-direction: column; gap: 2px; }
  .option.klein { padding: 0 var(--a4); justify-content: center; }
  .option[aria-checked='true'] { border-color: var(--akzent); }
  .farbe { width: var(--ziel); height: var(--ziel); border-radius: 50%; border: 2px solid var(--linie); cursor: pointer; font-size: 12px; }
  .farbe[aria-checked='true'] { outline: 3px solid var(--text); outline-offset: 2px; }
  .schalter { display: flex; align-items: center; gap: var(--a3); min-height: var(--ziel); cursor: pointer; }
  .schalter input { width: 22px; height: 22px; accent-color: var(--akzent); }
</style>
