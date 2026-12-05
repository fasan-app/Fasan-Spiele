<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Regal: Überschrift mit „Alle ›“ und eine waagerecht wischbare Reihe von Spielen (Entwurf S1).
     Die Ränder blenden aus, solange noch Spiele folgen: zwei Verläufe über der Reihe, an deren Scrollstand gebunden
     (scroll-driven animation im Compositor). Keine Maske (zwang auf Android jede Reihe in eine eigene Maskenebene → Ruckeln),
     kein Skript beim Wischen. Ohne Unterstützung fehlt nur die Blende.
     Wischen hat einen sichtbaren Zwilling: „Alle ›“ öffnet die ganze Sammlung als Liste (Regelwerk 1.7). -->
<script lang="ts">
  import type { SpielEintrag } from '../spiele/katalog';
  import Miniatur from '../ui/Miniatur.svelte';
  import { t, tn } from '../texte';
  let { titel, ziel, spiele }: { titel: string; ziel: string; spiele: SpielEintrag[] } = $props();

</script>

<section class="regal">
  <div class="kopf">
    <h2>{titel}</h2>
    <a class="alle" href={ziel} aria-label={t('start.alleIn', titel)}>{t('start.alle')} <span class="zahl">{spiele.length}</span><span aria-hidden="true"> ›</span></a>
  </div>
  <div class="band">
  <ul class="reihe" aria-label={tn('start.spiele', spiele.length)}>
    {#each spiele as s (s.id)}
      <li><a class="karte-spiel" href="#/spiel/{s.id}">
        <Miniatur spiel={s} groesse={76} />
        <span class="name">{s.name}</span>
      </a></li>
    {/each}
  </ul>
  <span class="rand links" aria-hidden="true"></span><span class="rand rechts" aria-hidden="true"></span>
  </div>
</section>

<style>
  /* Dichte (Nutzer 05.12.): Abstände nach Split-Regel 11 – innen 8, zwischen Gruppen 16; Tippziel „Alle“ bleibt 48 px hoch, nimmt aber nur Zeilenhöhe ein. */
  .regal { margin-top: var(--a4); }
  .kopf { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); }
  h2 { font-size: 17px; margin: 0; line-height: 24px; min-width: 0; }
  .alle { flex: none; display: inline-flex; align-items: center; min-height: var(--ziel); margin-block: -12px; padding: 0 var(--a2); margin-right: calc(-1 * var(--a2)); font-size: 15px;
    color: var(--akzent); font-weight: 600; text-decoration: none; white-space: nowrap; }
  .zahl { color: var(--leise); font-weight: 400; margin-left: var(--a1); }
  .band { position: relative; timeline-scope: --reihe; }
  .reihe { list-style: none; display: flex; gap: var(--a3); overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity;
    margin: 0 calc(-1 * var(--a4)); padding: var(--a2) var(--a4) 0; scroll-padding-inline: var(--a4); scrollbar-width: none;
    scroll-timeline: --reihe x; }
  .reihe::-webkit-scrollbar { display: none; }
  .rand { position: absolute; top: 0; bottom: 0; width: 40px; pointer-events: none; opacity: 0; }
  .rand.links { left: calc(-1 * var(--a4)); background: linear-gradient(90deg, var(--grund), transparent); }
  .rand.rechts { right: calc(-1 * var(--a4)); background: linear-gradient(270deg, var(--grund), transparent); }
  @supports (animation-timeline: scroll()) {
    .rand.links { animation: an linear both; animation-timeline: --reihe; animation-range: 0 24px; }
    .rand.rechts { animation: aus linear both; animation-timeline: --reihe; animation-range: calc(100% - 48px) 100%; }
  }
  @keyframes an { from { opacity: 0; } to { opacity: 1; } }
  @keyframes aus { from { opacity: 1; } to { opacity: 0; } }
  li { flex: none; width: 76px; scroll-snap-align: start; }
  .karte-spiel { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--a1); text-decoration: none; color: var(--text); border-radius: var(--r2); }
  .karte-spiel :global(.mini) { border-radius: 18px; transition: transform 120ms ease-out; }
  .karte-spiel:active :global(.mini) { transform: scale(.96); }
  /* Trennen nur lange Wörter (ab 10 Zeichen, je Teil mindestens 4): „Reaktions-zeit“ ja, „ei-ner“ nie. */
  .name { font-weight: 600; font-size: 14px; line-height: 1.25; margin-top: var(--a1); overflow-wrap: break-word; hyphens: auto; hyphenate-limit-chars: 10 4 4; }
</style>
