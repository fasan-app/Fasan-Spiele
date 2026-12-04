<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Regal: Überschrift mit „Alle ›“ und eine waagerecht wischbare Reihe von Spielen (Entwurf S1).
     Der rechte Rand blendet aus, solange noch Spiele folgen (Maske statt Unschärfe, billig auch auf alten Geräten).
     Wischen hat einen sichtbaren Zwilling: „Alle ›“ öffnet die ganze Sammlung als Liste (Regelwerk 1.7). -->
<script lang="ts">
  import type { SpielEintrag } from '../spiele/katalog';
  import Miniatur from '../ui/Miniatur.svelte';
  import { t, tn } from '../texte';
  let { titel, ziel, spiele, unter }: { titel: string; ziel: string; spiele: SpielEintrag[]; unter: (s: SpielEintrag) => string } = $props();

  let reihe: HTMLElement | undefined = $state();
  let mehrRechts = $state(false), mehrLinks = $state(false);
  function lage() {
    if (!reihe) return;
    mehrLinks = reihe.scrollLeft > 4;
    mehrRechts = reihe.scrollLeft + reihe.clientWidth < reihe.scrollWidth - 4;
  }
  $effect(() => {
    if (!reihe) return;
    lage();
    const ro = new ResizeObserver(lage); ro.observe(reihe);
    return () => ro.disconnect();
  });
</script>

<section class="regal">
  <div class="kopf">
    <h2>{titel}</h2>
    <a class="alle" href={ziel} aria-label={t('start.alleIn', titel)}>{t('start.alle')} <span class="zahl">{spiele.length}</span><span aria-hidden="true"> ›</span></a>
  </div>
  <ul class="reihe" class:rechts={mehrRechts} class:links={mehrLinks} bind:this={reihe} onscroll={lage} aria-label={tn('start.spiele', spiele.length)}>
    {#each spiele as s (s.id)}
      <li><a class="karte-spiel" href="#/spiel/{s.id}">
        <Miniatur spiel={s} groesse={96} />
        <span class="name">{s.name}</span>
        <span class="unter">{unter(s)}</span>
      </a></li>
    {/each}
  </ul>
</section>

<style>
  .regal { margin-top: var(--a4); }
  .kopf { display: flex; align-items: center; justify-content: space-between; gap: var(--a3); }
  h2 { font-size: 18px; margin: 0; line-height: 1.2; min-width: 0; }
  .alle { flex: none; display: inline-flex; align-items: center; min-height: var(--ziel); padding: 0 var(--a2); margin-right: calc(-1 * var(--a2));
    color: var(--akzent); font-weight: 600; text-decoration: none; white-space: nowrap; }
  .zahl { color: var(--leise); font-weight: 400; margin-left: var(--a1); }
  .reihe { list-style: none; display: flex; gap: var(--a3); overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity;
    margin: 0 calc(-1 * var(--a4)); padding: var(--a1) var(--a4) var(--a2); scroll-padding-inline: var(--a4); scrollbar-width: none;
    --l: 0px; --r: 0px; -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 var(--l), #000 calc(100% - var(--r)), transparent 100%);
    mask-image: linear-gradient(90deg, transparent 0, #000 var(--l), #000 calc(100% - var(--r)), transparent 100%); }
  .reihe::-webkit-scrollbar { display: none; }
  .reihe.rechts { --r: 48px; }
  .reihe.links { --l: 24px; }
  li { flex: none; width: 104px; scroll-snap-align: start; }
  .karte-spiel { display: grid; gap: var(--a1); text-decoration: none; color: var(--text); border-radius: var(--r2); }
  .karte-spiel :global(.mini) { border-radius: var(--r3); transition: transform 120ms ease-out; }
  .karte-spiel:active :global(.mini) { transform: scale(.96); }
  .name { font-weight: 600; font-size: 15px; line-height: 1.2; margin-top: var(--a1); overflow-wrap: anywhere; hyphens: auto; }
  .unter { font-size: 14px; color: var(--leise); line-height: 1.2; }
</style>
