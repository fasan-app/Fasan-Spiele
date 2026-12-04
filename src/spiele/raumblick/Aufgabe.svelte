<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Raumblick, eine Aufgabe: Vorlage oben, vier Antworten. Wert = Zeit bis zur richtigen Antwort, falsch = daneben. -->
<script lang="ts">
  import Figur3d from './Figur3d.svelte';
  import Ansicht2d from './Ansicht2d.svelte';
  import { drehAufgabe, ansichtAufgabe, type Figur } from './figuren';
  import { Strom } from '../../kern/zufall';
  let { fertig, art, schwer }: { fertig: (w: number | null | undefined) => void; art: 'drehen' | 'ansicht'; schwer: boolean } = $props();
  const z = Strom.frisch();
  // svelte-ignore state_referenced_locally
  const a = art === 'drehen' ? drehAufgabe(z, schwer) : ansichtAufgabe(z, schwer);
  const t0 = performance.now();
  let gewaehlt: number | null = $state(null);
  function waehle(i: number) {
    if (gewaehlt !== null) return;
    gewaehlt = i;
    setTimeout(() => fertig(i === a.richtig ? Math.round(performance.now() - t0) : null), i === a.richtig ? 450 : 1400);
  }
  const SEITE: Record<string, string> = { oben: 'von oben', unten: 'von unten', vorn: 'von vorn', hinten: 'von hinten', rechts: 'von rechts', links: 'von links' };
</script>

<div class="aufgabe">
  <p class="frage">{a.art === 'drehen' ? 'Welche Figur ist dieselbe, nur gedreht? (Spiegelbilder zählen nicht.)' : `Wie sieht die Figur ${SEITE[a.seite!]} aus?`}</p>
  <div class="vorlage"><Figur3d figur={a.vorlage} farbe="#E9B23C" seiten={a.art === 'ansicht'} groesse={200} /></div>
  <div class="optionen">
    {#each a.optionen as o, i (i)}
      <button class="option" class:richtig={gewaehlt !== null && i === a.richtig} class:falsch={gewaehlt === i && i !== a.richtig}
        onclick={() => waehle(i)} aria-label="Antwort {i + 1}">
        {#if a.art === 'drehen'}<Figur3d figur={o as Figur} groesse={120} />{:else}<Ansicht2d zellen={o as string[]} />{/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .aufgabe { display: grid; gap: var(--a3); justify-items: center; }
  .frage { font-weight: 600; text-align: center; margin: 0; }
  .vorlage { padding: var(--a3); border-radius: var(--r3); background: var(--flaeche); color: var(--leise); box-shadow: 0 6px 20px rgb(0 0 0 / .08); }
  .optionen { display: grid; grid-template-columns: repeat(2, minmax(0, 170px)); gap: var(--a3); width: 100%; justify-content: center; }
  .option { display: grid; place-items: center; min-height: 140px; border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche); color: var(--text); cursor: pointer;
    transition: transform var(--dauer), border-color var(--dauer); }
  .option:active { transform: scale(.97); }
  .option.richtig { border-color: var(--gut); box-shadow: 0 0 0 3px var(--gut) inset; }
  .option.falsch { border-color: var(--schlecht); box-shadow: 0 0 0 3px var(--schlecht) inset; }
  @media (min-width: 720px) { .optionen { grid-template-columns: repeat(4, minmax(0, 170px)); } }
</style>
