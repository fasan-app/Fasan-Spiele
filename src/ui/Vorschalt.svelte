<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Vorschaltseite vor jedem Spiel (Entwurf V2, freigegeben 04.12. 18:49): Name, ein Satz, „So geht's“,
     Einstellungen des Spiels (Mitspielen, Stärke …), dein Stand, Platz für Einladungen, „Spielen“ fest unten an immer derselben Stelle.
     Jedes Spiel nutzt diese eine Seite; was es zusätzlich braucht, reicht es über Snippets herein. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { rahmen } from './vorschalt';
  import { t } from '../texte';

  let { spielen, spielenText, optionen, stand, zusatz, fuss }: {
    spielen: () => void; spielenText?: string;
    optionen?: Snippet; stand?: Snippet; zusatz?: Snippet; fuss?: Snippet;
  } = $props();
  const r = rahmen();
  $effect(() => { if (!r) return; r.zustand.vorschalt = true; return () => { r.zustand.vorschalt = false; }; });
  const gemeinsam = $derived(!!r && /[2-9]/.test(r.spiel.spieler));
</script>

<div class="vorschalt">
  {#if r}
    <h2>{r.spiel.name}</h2>
    <p class="kurz">{r.spiel.kurz}</p>
    <button class="sogehts" onclick={r.anleitungZeigen}>{t('app.soGehts')}<span class="pfeil" aria-hidden="true">›</span></button>
  {/if}
  {#if optionen}<div class="optionen">{@render optionen()}</div>{/if}
  {#if stand}
    <section class="stand karte">
      <h3>{t('vorschalt.stand')}</h3>
      {@render stand()}
    </section>
  {/if}
  {#if zusatz}{@render zusatz()}{/if}
  {#if gemeinsam}
    <p class="platz"><span>{t('bald.einladen')}</span><span class="bald">{t('allg.kommtSpaeter')}</span></p>
  {/if}
  <div class="fuss">
    {#if fuss}{@render fuss()}{/if}
    <button class="knopf haupt" onclick={spielen}>{spielenText ?? t('vorschalt.spielen')}</button>
  </div>
</div>

<style>
  .vorschalt { flex: 1; margin-bottom: calc(-1 * var(--a6)); display: flex; flex-direction: column; gap: var(--a4); animation: auf calc(var(--dauer) * 1.2) ease-out both; }
  @keyframes auf { from { opacity: 0; } }
  h2 { font-size: 30px; line-height: 1.1; margin: var(--a2) 0 0; letter-spacing: -0.015em; overflow-wrap: anywhere; hyphens: auto; }
  .kurz { margin: calc(-1 * var(--a2)) 0 0; font-size: 17px; color: var(--leise); line-height: 1.45; }
  .sogehts { justify-self: start; align-self: flex-start; margin: calc(-1 * var(--a4)) 0 calc(-1 * var(--a2)); background: none; border: 0; padding: 0; min-height: var(--ziel); color: var(--akzent); font: inherit; font-weight: 600; cursor: pointer;
    white-space: nowrap; }
  .pfeil { margin-left: 4px; }
  .optionen { display: grid; gap: var(--a4); }
  .stand { display: grid; gap: var(--a2); }
  h3 { font-size: 15px; margin: 0; color: var(--leise); }
  .platz { margin: 0; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--a2); min-height: 56px;
    padding: var(--a2) var(--a3); border: 2px dashed var(--linie); border-radius: var(--r2); color: var(--leise); font-weight: 600; }
  .bald { font-weight: 400; font-size: 14px; }
  /* Fest unten im Rahmen: der Hauptknopf steht immer an derselben Stelle, auch wenn oben mehr Einstellungen sind. */
  .fuss { position: sticky; bottom: 0; margin-top: auto; display: flex; gap: var(--a2); align-items: center;
    padding: var(--a3) 0 var(--a4); /* Sicherheitsabstand unten gibt schon der Rahmen */ background: linear-gradient(transparent, var(--grund) 18px); }
  .haupt { flex: 1; min-height: 56px; font-size: 18px; }
</style>
