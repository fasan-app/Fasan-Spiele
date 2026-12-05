<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Auswahl auf der Vorschaltseite (Entwurf V2): Überschrift plus gleich breite Felder.
     Gewählt = Fläche, Schatten und fett (Form plus Farbe, kein Häkchen, das die Breite ändert; Prüfliste W10).
     Nicht verfügbare Werte stehen ausgegraut mit Grund da, statt zu fehlen (Prüfliste G1). Ab 5 Werten bricht die Reihe um. -->
<script lang="ts" generics="T">
  import type { Wert } from './vorschalt';
  import { untrack } from 'svelte';
  import { lesen, schreiben } from '../kern/speicher';
  let { titel, werte, wert = $bindable(), onwahl, merke, spalten: spaltenWunsch }: {
    titel: string; werte: Wert<T>[]; wert: T; onwahl?: (w: T) => void;
    /** Zahl der Spalten, wenn die Standardaufteilung (höchstens 4 je Reihe) nicht passt, z. B. fünf kurze Zahlen in einer Reihe */
    spalten?: number;
    /** Speicherschlüssel: die Wahl gilt beim nächsten Öffnen wieder (nur gültige, verfügbare Werte werden übernommen). */
    merke?: string;
  } = $props();
  // einmal beim Erscheinen laden (untrack: spätere Änderungen von merke/werte laden nicht neu)
  $effect(() => untrack(() => { if (merke) void lesen<T>(merke).then((w) => { if (w !== undefined && werte.some((x) => x.wert === w && !x.aus) && w !== wert) { wert = w; onwahl?.(w); } }); }));
  const spalten = $derived(spaltenWunsch ?? (werte.length <= 4 ? werte.length : Math.ceil(werte.length / Math.ceil(werte.length / 4))));
</script>

<div class="wahl">
  <span class="titel" id={`w-${titel}`}>{titel}</span>
  <div class="felder" role="radiogroup" aria-labelledby={`w-${titel}`} style:--spalten={spalten}>
    {#each werte as w, i (i)}
      <button role="radio" aria-checked={wert === w.wert} disabled={!!w.aus} class:an={wert === w.wert}
        onclick={() => { wert = w.wert; onwahl?.(w.wert); if (merke) void schreiben(merke, w.wert); }}>
        <span>{w.text}</span>{#if w.aus}<small>{w.aus}</small>{/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .wahl { display: grid; gap: var(--a2); }
  .titel { font-size: 15px; font-weight: 600; color: var(--leise); }
  .felder { display: grid; grid-template-columns: repeat(var(--spalten), minmax(0, 1fr)); gap: 3px; padding: 3px; border-radius: calc(var(--r2) + 3px);
    background: var(--flaeche2); }
  button { min-height: var(--ziel); padding: var(--a1) var(--a2); border: 0; border-radius: var(--r2); background: none; color: var(--text); font: inherit;
    font-size: 15px; line-height: 1.2; cursor: pointer; display: grid; place-content: center; text-align: center; overflow-wrap: anywhere; hyphens: auto;
    transition: background var(--dauer), box-shadow var(--dauer); }
  button.an { background: var(--flaeche); font-weight: 700; box-shadow: 0 1px 3px rgb(0 0 0 / .16), inset 0 0 0 1.5px var(--akzent); }
  button:disabled { color: var(--leise); cursor: default; }
  small { font-size: 14px; font-weight: 400; color: var(--leise); }
  :root[data-stil='bauhaus'] .felder { border: 2px solid var(--linie); }
</style>
