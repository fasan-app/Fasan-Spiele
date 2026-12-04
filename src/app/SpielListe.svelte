<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Liste von Spielen mit Miniatur, Name, Zeile darunter und Stern (Favorit). Für „Alle ›“ und die Suche.
     Der Stern ändert Farbe und Füllung (Form plus Farbe, nie Farbe allein) und nie seine Breite. -->
<script lang="ts">
  import type { SpielEintrag } from '../spiele/katalog';
  import Miniatur from '../ui/Miniatur.svelte';
  import { melde } from '../ui/rueckmeldung';
  import { favoritSetzen, meta, type Nutzerdaten } from './sammlungen';
  import { t } from '../texte';
  let { spiele, daten }: { spiele: SpielEintrag[]; daten: Nutzerdaten } = $props();
  async function stern(id: string) { melde('tick'); await favoritSetzen(daten, id); }
</script>

<ul class="gruppe">
  {#each spiele as s (s.id)}
    {@const fav = daten.favoriten.includes(s.id)}
    <li>
      <a href="#/spiel/{s.id}" class="ziel">
        <Miniatur spiel={s} groesse={48} />
        <span class="text"><span class="name">{s.name}</span><span class="unter">{meta(s)}</span></span>
      </a>
      <button class="stern" class:an={fav} onclick={() => stern(s.id)} aria-pressed={fav} aria-label={t(fav ? 'start.favWeg' : 'start.favDazu', s.name)}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" stroke-linejoin="round" stroke-width="1.6"/></svg>
      </button>
    </li>
  {/each}
</ul>

<style>
  .gruppe { list-style: none; margin: 0; padding: 0; background: var(--flaeche); border-radius: var(--r2); overflow: hidden; }
  :root[data-stil='bauhaus'] .gruppe { border: 2px solid var(--linie); }
  li { display: flex; align-items: center; gap: var(--a1); padding-right: var(--a1); position: relative; }
  li + li::before { content: ''; position: absolute; top: 0; left: 76px; right: 0; border-top: 1px solid var(--linie); }
  .ziel { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--a3); padding: 10px var(--a4); text-decoration: none; color: var(--text); min-height: 68px; }
  .ziel:active { background: var(--flaeche2); }
  .text { display: grid; min-width: 0; }
  .name { font-weight: 600; font-size: 17px; overflow-wrap: anywhere; }
  .unter { font-size: 14px; color: var(--leise); }
  .stern { flex: none; width: var(--ziel); height: var(--ziel); display: inline-flex; align-items: center; justify-content: center;
    background: none; border: 0; color: var(--leise); cursor: pointer; border-radius: 999px; }
  .stern svg { fill: none; stroke: currentColor; transition: transform var(--dauer), fill var(--dauer); }
  .stern.an { color: #B7791F; }
  .stern.an svg { fill: #E9B23C; transform: scale(1.08); }
  @media (min-width: 900px) {
    .gruppe { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: var(--linie); }
    li { background: var(--flaeche); }
    li + li::before { display: none; }
  }
</style>
